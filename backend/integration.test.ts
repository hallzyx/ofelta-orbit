import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { DatabaseSync } from "node:sqlite";
import { randomBytes, randomUUID, createHash } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";
import { Keypair, scValToNative } from "@stellar/stellar-sdk";
import { Server } from "@stellar/stellar-sdk/rpc";

test(
  "Rondas, reservas, recuperación y cierre en Stellar Testnet",
  { timeout: 330000 },
  async (t) => {
    const dir = mkdtempSync(join(tmpdir(), "ofelta-test-"));
    const filename = join(dir, "isolated.sqlite");
    const base = "http://127.0.0.1:18787/api/";
    async function start() {
      const child = spawn(
        process.execPath,
        ["--experimental-strip-types", "server.ts", "--hackathon"],
        {
          env: { ...process.env, PORT: "18787", OFELTA_DB: filename },
          stdio: ["ignore", "pipe", "inherit"],
        },
      );
      await once(child.stdout, "data", { signal: AbortSignal.timeout(8000) });
      return child;
    }
    let child = await start();
    const db = new DatabaseSync(filename);
    db.exec("PRAGMA busy_timeout=5000");
    async function stop() {
      const closed = once(child, "exit");
      child.kill();
      await closed;
    }
    t.after(async () => {
      await stop();
      db.close();
      rmSync(dir, { recursive: true, force: true });
    });
    const token = randomBytes(32).toString("hex");
    const signer = Keypair.random();
    const headers = {
      Authorization: "Bearer " + token,
      "Content-Type": "application/json",
    };
    const api = async (path: string) =>
      (await fetch(base + path, { headers })).json();
    const post = (payload: unknown) =>
      fetch(base + "checkout", {
        method: "POST",
        headers,
        body: JSON.stringify(payload),
      });
    const sign = (source: number, personal = false, units = 1) => {
      const id = randomUUID(),
        name = "Bodega QA",
        timestamp = Date.now();
      const owner = createHash("sha256").update(token).digest("hex");
      const data = JSON.stringify([
        "OFELTA",
        owner,
        id,
        source,
        personal,
        units,
        41 * units,
        name,
        timestamp,
      ]);
      return {
        id,
        name,
        source,
        personal,
        units,
        timestamp,
        signer: signer.publicKey(),
        signature: signer
          .sign(createHash("sha256").update(data).digest())
          .toString("base64url"),
      };
    };
    const oil = async () =>
      (await api("offers")).offers.find((o: { product: string }) =>
        o.product.startsWith("Aceite"),
      );
    const ids = new Set<number>();
    for (let i = 0; i < 12; i++) {
      const o = await oil();
      assert.equal(o.remaining, 10);
      ids.add(o.id);
      db.prepare("UPDATE offers SET deadline_ts=1 WHERE id=?").run(o.id);
    }
    assert.equal(ids.size, 12);
    const current = await oil();
    assert.equal(db.prepare("SELECT count(*) AS n FROM purchases WHERE owner LIKE 'demo:%'").get()?.n, 0);
    const lots = (await api("offers")).offers.map((offer: { goal_units: number }) => offer.goal_units);
    assert.deepEqual(lots, [10, 20, 5]);
    db.prepare("UPDATE offers SET deadline_ts=? WHERE id=?")
      .run(Date.now() + 165000, current.id);
    assert.equal((await post(sign(current.id, false, 11))).status, 409);
    const first = sign(current.id, false, 4);
    assert.equal((await post({ ...first, units: 5 })).status, 409);
    assert.equal((await post(sign(1))).status, 409);
    assert.equal((await post(first)).status, 200);
    assert.equal((await post(first)).status, 200);
    assert.equal((await post(sign(current.id))).status, 409);
    assert.equal((await api("account")).reserved, 164);
    async function waitFor(id: string, state: string, ready = (_order: Awaited<ReturnType<typeof api>>) => true) {
      for (let n = 0; n < 195; n++) {
        const order = await api("orders/" + id);
        if (order.state === state && ready(order)) return order;
        assert.notEqual(order.state, "failed");
        await delay(1000);
      }
      throw Error("No se alcanzó " + state);
    }
    const reserved = await waitFor(first.id, "held");
    assert.ok(reserved.hash);
    assert.equal(reserved.amountUsdz, "46.8571428");
    assert.equal(reserved.penPerUsdz, 3.5);
    const complete = await waitFor(first.id, "held", (o) => o.offer.remaining === 0);
    const demoHashes = (order: typeof complete): string[] =>
      order.participants.flatMap(({ hash }: { hash: string | null }) => hash ? [hash] : []);
    const deposits = demoHashes(complete);
    assert.equal(deposits.length, 3);
    assert.equal(complete.offer.joinedCount, 4);
    assert.equal(complete.offer.committedUnits, 10);
    assert.ok(deposits.every((hash) => hash !== complete.hash));
    await stop();
    child = await start();
    assert.deepEqual(demoHashes(await api("orders/" + first.id)), deposits);
    db.exec(`
      CREATE TRIGGER shortened_personal_test_round AFTER INSERT ON offers
      WHEN NEW.kind='colecta' BEGIN
        UPDATE offers SET goal_units=20, deadline_ts=NEW.created_at+38000 WHERE id=NEW.id;
      END;
    `);
    const second = sign((await oil()).id, true);
    assert.equal((await post(second)).status, 200);
    const personal = await waitFor(second.id, "held", (o) => demoHashes(o).length > 0);
    for (let n = 0; n < 15 && (await oil()).id === current.id; n++)
      await delay(1000);
    assert.notEqual((await oil()).id, current.id);
    assert.equal((await api("orders/" + first.id)).offer.remaining, 0);
    await stop();
    child = await start();
    const refund = await waitFor(second.id, "refunded");
    const settled = await waitFor(first.id, "settled");
    assert.ok(refund.closing && settled.closing);
    assert.equal(refund.payout, null);
    assert.deepEqual(settled.payout, { vendor: "115.9714285", fee: "1.1714285" });
    assert.equal(settled.escrow.contract, refund.escrow.contract);
    assert.notEqual(settled.escrow.order_id, refund.escrow.order_id);
    const rpc = new Server("https://soroban-testnet.stellar.org");
    async function event(hash: string, name: string) {
      const tx = await rpc.getTransaction(hash);
      assert.equal(tx.status, "SUCCESS");
      const result = tx.events.contractEventsXdr.flat().find((entry) =>
        entry.body().v0().topics().length > 1 && scValToNative(entry.body().v0().topics()[1]) === name
      );
      assert.ok(result, name);
      return scValToNative(result.body().v0().data());
    }
    const buyer = await event(reserved.hash, "commit");
    const firstDemo = await event(deposits[0], "commit");
    const reused = await event(demoHashes(personal)[0], "commit");
    assert.equal(String(buyer[0]), settled.escrow.order_id);
    assert.equal(firstDemo[0], buyer[0]);
    assert.notEqual(firstDemo[1], buyer[1]);
    assert.equal(firstDemo[1], reused[1]);
    assert.equal(String(reused[0]), refund.escrow.order_id);
    assert.equal(buyer[2], 4);
    assert.equal(firstDemo[2], 2);
    assert.deepEqual(await event(settled.closing, "payout"), [buyer[0], 1171428570n, 1159714285n, 11714285n]);
    assert.deepEqual((await event(refund.closing, "close_order")).at(-1), ["Refunded"]);
    console.log("Soroban receipts:", JSON.stringify({
      escrow: settled.escrow, buyer: reserved.hash, demos: deposits,
      settlement: settled.closing, reused: demoHashes(personal)[0], refund: refund.closing,
    }));
    const account = await api("account");
    assert.equal(account.orders.length, 2);
    assert.equal(account.available, 2836);
    assert.equal(account.reserved, 0);
    assert.equal(account.spent, 164);
    assert.equal(
      (
        await fetch(base + "orders/" + first.id, {
          headers: {
            Authorization: "Bearer " + randomBytes(32).toString("hex"),
          },
        })
      ).status,
      404,
    );
  },
);
