import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import type { DatabaseSync } from "node:sqlite";
import {
  Address, Asset, authorizeEntry, Contract, Keypair, Networks,
  Operation, scValToNative, TransactionBuilder, xdr,
} from "@stellar/stellar-sdk";
import { Api, assembleTransaction, Server } from "@stellar/stellar-sdk/rpc";

const network = Networks.TESTNET;
type Step = {
  envelope: string;
  hash: string;
  expires: number;
  value: string | null;
};
type Receipt = { hash: string; value: xdr.ScVal };

export function escrowClient(db: DatabaseSync, rpc: Server) {
  db.exec(`
CREATE TABLE IF NOT EXISTS escrow_steps (
  id TEXT PRIMARY KEY, envelope TEXT NOT NULL, hash TEXT NOT NULL,
  expires INTEGER NOT NULL, value TEXT
);
CREATE TABLE IF NOT EXISTS escrow_rounds (
  offer_id INTEGER PRIMARY KEY, contract TEXT NOT NULL, order_id TEXT NOT NULL
);
`);
  const step = db.prepare("SELECT * FROM escrow_steps WHERE id=?");
  const drop = db.prepare("DELETE FROM escrow_steps WHERE id=?");

  async function submit(
    id: string, source: Keypair, operation: () => xdr.Operation,
    participant?: Keypair, deadline?: number,
  ): Promise<Receipt | undefined> {
    let saved = step.get(id) as Step | undefined;
    if (saved?.value)
      return { hash: saved.hash, value: xdr.ScVal.fromXDR(saved.value, "base64") };

    if (!saved) {
      const expires = Math.min(Math.floor(Date.now() / 1000) + 90, deadline ?? Infinity);
      if (expires <= Math.floor(Date.now() / 1000) + 5) return;
      const account = await rpc.getAccount(source.publicKey());
      const raw = new TransactionBuilder(account, { fee: "10000", networkPassphrase: network })
        .addOperation(operation()).setTimebounds(0, expires).build();
      const simulation = await rpc.simulateTransaction(raw);
      if (!Api.isSimulationSuccess(simulation) || !simulation.result) {
        const reason = Api.isSimulationError(simulation) ? simulation.error : "missing result";
        throw new Error(`Soroban ${id}: ${reason}`);
      }
      if (simulation.result.auth.length && participant) {
        const entries = simulation.result.auth;
        simulation.result.auth = await Promise.all(entries.map((entry) => {
          if (entry.credentials().switch().name === "sorobanCredentialsSourceAccount")
            return entry;
          const address = Address.fromScAddress(entry.credentials().address().address()).toString();
          if (address !== participant.publicKey())
            throw new Error("Unexpected Soroban authorization");
          return authorizeEntry(entry, participant, simulation.latestLedger + 30, network);
        }));
      }
      const signed = assembleTransaction(raw, simulation).build();
      signed.sign(source);
      saved = {
        envelope: signed.toXDR(), hash: signed.hash().toString("hex"), expires, value: null,
      };
      db.prepare("INSERT INTO escrow_steps VALUES(?,?,?,?,NULL)")
        .run(id, saved.envelope, saved.hash, saved.expires);
    }

    const result = await rpc.getTransaction(saved.hash);
    if (result.status === "SUCCESS") {
      const value = result.returnValue ?? xdr.ScVal.scvVoid();
      db.prepare("UPDATE escrow_steps SET value=?,envelope='' WHERE id=?")
        .run(value.toXDR("base64"), id);
      return { hash: saved.hash, value };
    }
    if (result.status === "FAILED" || result.latestLedgerCloseTime > saved.expires + 5) {
      drop.run(id);
      return;
    }
    const sent = await rpc.sendTransaction(TransactionBuilder.fromXDR(saved.envelope, network));
    if (sent.status === "ERROR")
      throw new Error(`Soroban ${id}: ${sent.errorResult?.result().switch().name ?? "submission rejected"}`);
  }

  async function instance(issuer: Keypair, treasury: Keypair, asset: Asset) {
    const wasm = readFileSync(process.env.OFELTA_ESCROW_WASM ||
      new URL("../contracts/ofelta-pooled/target/wasm32v1-none/release/ofelta_pooled.wasm", import.meta.url));
    const wasmHash = createHash("sha256").update(wasm).digest();
    const id = wasmHash.toString("hex");
    const token = asset.contractId(network);
    const instanceKey = new Contract(token).getFootprint();
    if (!(await rpc.getLedgerEntries(instanceKey)).entries.length) {
      if (!await submit(`sac:${token}`, issuer, () => Operation.createStellarAssetContract({ asset })))
        return;
    }
    if (!await submit(`wasm:${id}`, issuer, () => Operation.uploadContractWasm({ wasm }))) return;
    const created = await submit(`instance:${id}`, issuer, () => Operation.createCustomContract({
      address: Address.fromString(issuer.publicKey()),
      wasmHash,
      salt: createHash("sha256").update("ofelta-marketplace:" + id).digest(),
      constructorArgs: [issuer.publicKey(), treasury.publicKey(), token].map((a) =>
        Address.fromString(a).toScVal()),
    }));
    return created && Address.fromScVal(created.value).toString();
  }

  return { submit, instance, hasStep: (id: string) => !!step.get(id) };
}

export const invoke = (id: string, method: string, ...args: xdr.ScVal[]) =>
  new Contract(id).call(method, ...args);

export function escrowState(value: xdr.ScVal) {
  const state = scValToNative(value);
  if (!Array.isArray(state) || !["Executed", "Refunded", "Cancelled"].includes(state[0]))
    throw new Error("Invalid escrow final state");
  return state[0] === "Executed" ? "settled" : "refunded";
}
