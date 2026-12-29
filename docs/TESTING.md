# Verification and troubleshooting

[Home](../README.md) / [Documentation](README.md) / Verification

## Local checks

Run the [setup](../README.md#run-locally) first. Use each command block in its indicated directory.

```sh
# frontend/
pnpm typecheck
pnpm lint
pnpm build
```

Vite writes `dist/`. A large-chunk advisory is a performance warning, not a failed build.

```sh
# backend/
npm run typecheck
npm run lint
npm run test:testnet
```

The [integration test](../backend/integration.test.ts) starts a separate API on port 18787 with temporary SQLite storage. Build the marketplace WASM first (`cargo build --locked --release --target wasm32v1-none` from `contracts/ofelta-pooled/`). The test needs internet access, Friendbot, Stellar RPC and Horizon. It verifies signature validation, duplicate protection, an automatic Soroban closing, a full refund, and reuse of an account across different on-chain rounds after restart. Short test deadlines are set on the isolated database before the contract order is created.

**Verified marketplace integration:** [isolated Testnet contract](https://stellar.expert/explorer/testnet/contract/CDBVN5GNSSBYFGLQI2V4PVFXKKWF43D654DOXS653VVCMLNARICRIJJZ) · [buyer deposit](https://stellar.expert/explorer/testnet/tx/f674ea8c9642e385d7613a121f34370a40dfbb7b641998353318a8762f5641d4) · [automated deposit](https://stellar.expert/explorer/testnet/tx/dd9b201555e86262a63260cf3fe0e9aae8b515586d682b21b5dd9b82e7f83bae) · [automatic settlement](https://stellar.expert/explorer/testnet/tx/2026c41dc34b7b43e630d36c89b90dad22e895937f1bb12f2f50dba6b0315ec2) · [reused participant](https://stellar.expert/explorer/testnet/tx/4aec070c0d79f1673e0e83d273fb3d317791c0f9365e214aff751eef40c19dcc) · [automatic refund](https://stellar.expert/explorer/testnet/tx/47c380b8799980878b08565ea11d1e8d9b49701c86ea7b38812e8edf06c0a005). In the two-shop settlement, 23.4285714 USDZ was held; the distributor received 23.1942857 USDZ and Ofelta received 0.2342857 USDZ.

```sh
# contracts/ofelta-pooled/
cargo test --locked
```

This runs the [native Rust tests](../contracts/ofelta-pooled/contracts/ofelta_pooled/src/test.rs) without a live account. See the [contract guide](../contracts/ofelta-pooled/README.md) for the WASM build.

## Browser review

| Scenario | Expected result |
| --- | --- |
| Browser language `es-PE` or `es-ES` | Spanish UI, `lang="es"`, search for `aceite` |
| Browser language `en-US` or `fr-FR` | English UI, `lang="en"`, search for `oil` |
| Visitor starts a personal group | Access screen, then the selected product with creation intent intact |
| Cancel the second passkey prompt | No successful activation message; retry the pending step |
| Cancel order authorization | No successful receipt; check the same order before retrying if a request was sent |
| Complete a group, then refresh | A replacement round is available; the original purchase remains in history |
| Open the pitch and press Ctrl + . | Notes follow the active slide, including in the detached speaker window |

Review at phone and desktop widths. Check labels, accessible names, receipt links, long text, the bottom navigation and the sign-out path.

## Common problems

- **No offers:** open `/api/health` through the Vite server. Check that ports 5173 and 8787 are free and the backend is running.
- **Passkey unavailable:** use `localhost`, enable a device screen lock and check browser support. A QR prompt may require Bluetooth on both devices.
- **Payment still pending:** inspect the server console and order state. Testnet funding, trustlines or network submission may take time. Restart with the same database to resume reconciliation.
- **Empty account:** use the same browser profile, origin and sign-in method. Do not delete the SQLite file or clear browser storage to refresh the catalog.
- **Contract unavailable:** check the selected network, ledger retention and potential Testnet resets. A historical explorer link is not a deployment guarantee.
