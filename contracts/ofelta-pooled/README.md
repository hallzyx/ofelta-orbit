# Ofelta pooled orders · Soroban V2

[Home](../../README.md) / [Architecture](../../ARCHITECTURE.md) / Contract

[Source](contracts/ofelta_pooled/src/lib.rs) · [Tests](contracts/ofelta_pooled/src/test.rs) · [Live contract and receipts](../../docs/TESTING.md#live-supplier-lot-verification)

The Rust contract escrows one token for group purchases. The deployed Testnet instance uses the USDZ Stellar Asset Contract. The [marketplace backend](../../backend/README.md) automatically deploys the catalog escrow for its own Testnet USDZ issuer when its first new order is confirmed. The older manually deployed demo retains its historical evidence.

## Build and test

Use Rust, Cargo, the `wasm32v1-none` target and Stellar CLI. The workspace pins dependencies with `Cargo.lock`. Run from `contracts/ofelta-pooled/`:

```sh
rustup target add wasm32v1-none
cargo test --locked
stellar contract build --optimize=false
```

Artifact: `target/wasm32v1-none/release/ofelta_pooled.wasm`. The marketplace image ships the tested copy at `backend/escrow.wasm` (SHA-256 `ba0a74ea9110587acebad8a48882ac5a32479eff882dc7325d0319d591170bdf`). When changing the Rust contract, build with `cargo build --locked --release --target wasm32v1-none`, repeat the Testnet checks, and replace that copy. Native tests use the SDK's in-memory environment. They do not require a funded account.

## Interface

| Function | Caller and effect |
| --- | --- |
| `__constructor` | Sets operator, treasury and asset at deployment. No setter exists. |
| `policy` | Reads those addresses and `fee_bps` (100). |
| `create_order` | Operator only. Three strictly increasing thresholds and strictly decreasing positive prices. Up to 12 shops and 7 days. |
| `create_unit_order` | Operator only. Creates an exact-size supplier lot at a fixed price. The same reference cannot be reopened with a different target. |
| `get_unit_target` | Reads the lot size; existing shop-count rounds return no unit target. |
| `create_catalog_order` | Operator only. Creates a fixed-price round with one shop threshold, capped at 12. The catalog reference makes creation retry-safe. |
| `commit_credit` | Operator and shop account authorize issuance and deposit in one Soroban invocation. For catalog rounds only. |
| `commit` | A participant authorizes `units × tier1_price` before the deadline. One commitment per address per order. |
| `get_order`, `get_commitment`, `current_price` | Read state, original deposit and current qualifying price. A missing price means the round has not reached its goal. |
| `cancel_order` | Organizer only, before the deadline. Refunds every participant. |
| `close_order` | Anyone at or after the deadline for tiered orders; the backend operator closes catalog orders. Pays a filled lot at its fixed price, applies the qualifying tier on a tiered order, or refunds all deposits. Retrying a terminal catalog close returns its state without paying twice. |

A successful close pays the vendor **gross minus floor(gross / 100)** and the treasury the fee. A token transfer failure aborts the entire invocation. Fix the underlying account or trustline problem before retrying.

## Inspect the live order without submitting

Inspect the [live USDZ asset and mint proof](../../docs/TESTING.md#live-usdz-issuance). Open the [live Testnet contract](https://stellar.expert/explorer/testnet/contract/CCUJWUVHO7LOBTZEZUNYT4FT2VWV75DP4ZUBQZVDFXX2NWZFESZBLPIU) and the [three receipts](../../docs/TESTING.md#live-supplier-lot-verification). To read its state directly with [Stellar CLI](https://developers.stellar.org/docs/tools/cli), use these POSIX shell commands. `--send=no` simulates the reads; the public source address needs no private key.

```sh
ID=CCUJWUVHO7LOBTZEZUNYT4FT2VWV75DP4ZUBQZVDFXX2NWZFESZBLPIU
READER=GDAKKCJQSM53JVJBAEHQ7LZOJJP3XDNLHIXNQNNZUJO7GNIHYIES7NMT
stellar contract invoke --network testnet --id "$ID" --source-account "$READER" --send=no -- get_unit_target --order_id 1
stellar contract invoke --network testnet --id "$ID" --source-account "$READER" --send=no -- get_order --order_id 1
```

The first call returns **5**. In the second, `total_units` is **5** and `participants` contains **3** addresses. The `tier*_min` fields are not the unit target; they are part of the shared order structure. `Open` means the lot has not settled, even if full. For settlement and refund receipts that do not require waiting for the public deadline, see the [isolated Testnet evidence](../../docs/TESTING.md#local-checks).

## Deploy a standalone instance

For a standalone Testnet instance, supply the desired public operator and treasury addresses and an existing asset contract ID. The recipients need the correct trustlines. Verify these immutable arguments before signing.

```sh
stellar contract deploy --network testnet --source-account YOUR_TESTNET_ALIAS \
  --wasm target/wasm32v1-none/release/ofelta_pooled.wasm \
  -- --operator "$OPERATOR" --treasury "$TREASURY" --asset "$ASSET_CONTRACT"
```

This creates a standalone instance; it does not switch the marketplace. The hosted backend provisions its own instance with its configured USDZ issuer. See the [historical V2 deployment](../../docs/liquidacion-usdz-v2.md) for the earlier proof.
