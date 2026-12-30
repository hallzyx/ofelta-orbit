# Verification and troubleshooting

[Home](../README.md) / [Documentation](README.md) / Verification

## Live supplier lot verification

The [public API](https://ofelta.arroz.dev/api/health) reports [`CCUJWUVHO7LOBTZEZUNYT4FT2VWV75DP4ZUBQZVDFXX2NWZFESZBLPIU`](https://stellar.expert/explorer/testnet/contract/CCUJWUVHO7LOBTZEZUNYT4FT2VWV75DP4ZUBQZVDFXX2NWZFESZBLPIU) for the live supplier-lot deployment. The on-chain WASM matches `backend/escrow.wasm`.

On December 30, 2026 (UTC), [canned-fish order #1 was created](https://stellar.expert/explorer/testnet/tx/05d130e9171fa90d17720de4e0c8418101c4de4b91eba23191e719e61f2ee27b). The contract’s `get_unit_target(1)` returned **5** and `get_order(1)` returned **5 cases from 3 distinct accounts**.

| Deposit | Cases | Testnet receipt |
| --- | ---: | --- |
| Buyer | 3 | [Confirmed](https://stellar.expert/explorer/testnet/tx/c5d40d8335d624aac5974f9eae53798576648c71b9f1af2b60a6ff3048eb00f2) |
| Demo shop 1 | 1 | [Confirmed](https://stellar.expert/explorer/testnet/tx/c172641da3eea2f3e00f69e57f41ea61436e6d00b1990f0f68eca3b27e823d71) |
| Demo shop 2 | 1 | [Confirmed](https://stellar.expert/explorer/testnet/tx/2c29da60f3f6a72d2d24366e4e0943d992ea0136479d2a3e96f7724455086f65) |

The order was `Open` when verified. These receipts show that the live order met its unit target, while the [isolated integration test](#local-checks) shows automatic settlement and refund.

### Live USDZ issuance

| Identifier | Stellar Testnet address |
| --- | --- |
| USDZ issuer | [`GDAKKCJQSM53JVJBAEHQ7LZOJJP3XDNLHIXNQNNZUJO7GNIHYIES7NMT`](https://stellar.expert/explorer/testnet/account/GDAKKCJQSM53JVJBAEHQ7LZOJJP3XDNLHIXNQNNZUJO7GNIHYIES7NMT) |
| USDZ Stellar Asset Contract (SAC) | [`CD2HHEW5MF4BBMRQPFA45TB2WFOPYORVX73YZ2POVEZLNVTFTEHV2KY3`](https://stellar.expert/explorer/testnet/contract/CD2HHEW5MF4BBMRQPFA45TB2WFOPYORVX73YZ2POVEZLNVTFTEHV2KY3) |
| Marketplace escrow | [`CCUJWUVHO7LOBTZEZUNYT4FT2VWV75DP4ZUBQZVDFXX2NWZFESZBLPIU`](https://stellar.expert/explorer/testnet/contract/CCUJWUVHO7LOBTZEZUNYT4FT2VWV75DP4ZUBQZVDFXX2NWZFESZBLPIU) |

The [three-case checkout transaction](https://stellar.expert/explorer/testnet/tx/c5d40d8335d624aac5974f9eae53798576648c71b9f1af2b60a6ff3048eb00f2) contains two events from the USDZ SAC: `mint` issued **44.5714287 USDZ** to the buyer’s backend-managed test account, then `transfer` moved that same amount into the escrow. The escrow’s `commit` event recorded the three cases against order #1. The mint and deposit were confirmed in one transaction.

The demo simulates shops, purchasing credit, and fulfillment. **USDZ issuance and transfers are recorded on Stellar Testnet.** The token has no fiat redemption in this demo.

## Live browser verification (Dokploy)

On December 29, 2026, a shopper used a passkey in the [public marketplace](https://ofelta.arroz.dev/bodega/ofertas) to reserve one S/41 case of sunflower oil. After that reservation was confirmed, four automated test shops joined. The room reached **5 of 5**. On-chain inspection confirmed five distinct Stellar addresses and five successful `commit_credit` transactions on [the Dokploy escrow](https://stellar.expert/explorer/testnet/contract/CCMYO374VB2C6AG7AIUZFCR3MVAZUWYZLANAQCVJD7YP22TACL4P7QB6), order **#1**.

| Participant | Testnet account | Confirmed deposit |
| --- | --- | --- |
| Shopper (passkey checkout) | [`GA3XBR…EAFJ`](https://stellar.expert/explorer/testnet/account/GA3XBR26SJ7PRWH66W7WG63ISOJBDVDQHBLN4XMH2IDJGPMPOUNYEAFJ) | [11.7142857 USDZ](https://stellar.expert/explorer/testnet/tx/fd3191487acb22e9bc0c6dcfc62f4fdbcb550d3c1e21311b8df91cc0e960c938) |
| Bodega Rosa (simulated) | [`GANBUK…VRI4`](https://stellar.expert/explorer/testnet/account/GANBUKH4LABA6LB6K3SLHI2EJ76A6DRYJTCKHOYCT564TTOXBFUYVRI4) | [11.7142857 USDZ](https://stellar.expert/explorer/testnet/tx/8ec1963b5ef7105c1a4082883cde41cce43e2a49c2a9a3d78f2425e11b8c6c02) |
| Bodega El Sol (simulated) | [`GDLEIK…ZSJ6`](https://stellar.expert/explorer/testnet/account/GDLEIKX6VGSNFJTERO4SLAAFE3G7E2VY6QVZGPKORAXC5TM5MAZ7ZSJ6) | [11.7142857 USDZ](https://stellar.expert/explorer/testnet/tx/3fb35a2d081e6ca28353bb9dd47074439684c68686114aa40d13c37976a1e36a) |
| Bodega Mary (simulated) | [`GDUB2X…X5PH`](https://stellar.expert/explorer/testnet/account/GDUB2XHGA5KM6W5CDFEONNW4YYWSXKDPUFFVWECDIO4IWPCK342BX5PH) | [11.7142857 USDZ](https://stellar.expert/explorer/testnet/tx/700d428605654a0d4f6e0c2fdd8daa532c050a40a31165ff1dbb3aee98bc55dc) |
| Bodega Tito (simulated) | [`GAJKMC…FKJQ`](https://stellar.expert/explorer/testnet/account/GAJKMC4D3QMSCHEZB2MUSVAMSTVRWDKNXIP5TZOE47LCLB5PGLGHFKJQ) | [11.7142857 USDZ](https://stellar.expert/explorer/testnet/tx/4063a28edb13ec58bd24007f2e72fe1746736a996b6e586b1e4194e5c4f65299) |

The contract records **five cases** and **58.5714285 USDZ** in test deposits. Each participant uses a separate **backend-managed Stellar account**. Friendbot provides test XLM when a new account needs to be activated. For each deposit, the issuer mints test USDZ to that shop’s account and the account transfers it to the escrow in the **same Soroban transaction**. Automated accounts are reused across rounds. The shopper’s passkey authorizes checkout; the backend-managed depositor is separate from the shopper’s passkey wallet.

This receipt is from the earlier shop-count rule. New rounds use supplier-defined unit targets; this existing order was not migrated.

**Closing status at verification:** `Open`, with the minimum already reached. The backend is scheduled to invoke closing after December 31, 2026 at 13:47:43 Peru time (18:47:43 UTC). The live receipts above prove reservation and group formation. Automatic settlement and full refunds were separately verified in the [isolated Testnet integration](#local-checks) below.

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

The [integration test](../backend/integration.test.ts) starts a separate API on port 18787 with temporary SQLite storage. It uses the verified `backend/escrow.wasm` by default; set `OFELTA_ESCROW_WASM` to exercise a locally rebuilt artifact. The test needs internet access, Friendbot, Stellar RPC and Horizon. It verifies signature validation, duplicate protection, a multi-unit target, rejection of oversized reservations, an automatic Soroban closing, a full refund, and reuse of an account across different on-chain rounds after restart. Short test deadlines are set on the isolated database before the contract order is created.

**Verified supplier-lot integration:** [isolated Testnet contract](https://stellar.expert/explorer/testnet/contract/CBHW243GWF2AZMOJW3NGIPGMEQKFE5MJSGQGF47HPALLV33ORVF3CTTF) · [four-case buyer deposit](https://stellar.expert/explorer/testnet/tx/1656a2675416b553f9281c75e86e3d7a06897f551be8b72f8cd922385baffbef) · [automatic settlement](https://stellar.expert/explorer/testnet/tx/798f3261a6cebfa4d06a1d66b1f8b8f6aa38ae690f9f6414f23798de705ac9d6) · [automatic refund for an incomplete lot](https://stellar.expert/explorer/testnet/tx/ff7d76499a887047bb4655e0ba163e06bd15e4da7222cc790c85d7e36bd3765b). One buyer and three simulated shops deposited **4 + 2 + 2 + 2 cases**. The ten-case oil lot settled at its deadline, paying 115.9714285 USDZ to the distributor and 1.1714285 USDZ to Ofelta.

**Earlier shop-count integration evidence:** [isolated Testnet contract](https://stellar.expert/explorer/testnet/contract/CDBVN5GNSSBYFGLQI2V4PVFXKKWF43D654DOXS653VVCMLNARICRIJJZ) · [buyer deposit](https://stellar.expert/explorer/testnet/tx/f674ea8c9642e385d7613a121f34370a40dfbb7b641998353318a8762f5641d4) · [automated deposit](https://stellar.expert/explorer/testnet/tx/dd9b201555e86262a63260cf3fe0e9aae8b515586d682b21b5dd9b82e7f83bae) · [automatic settlement](https://stellar.expert/explorer/testnet/tx/2026c41dc34b7b43e630d36c89b90dad22e895937f1bb12f2f50dba6b0315ec2) · [reused participant](https://stellar.expert/explorer/testnet/tx/4aec070c0d79f1673e0e83d273fb3d317791c0f9365e214aff751eef40c19dcc) · [automatic refund](https://stellar.expert/explorer/testnet/tx/47c380b8799980878b08565ea11d1e8d9b49701c86ea7b38812e8edf06c0a005). In the two-shop settlement, 23.4285714 USDZ was held; the distributor received 23.1942857 USDZ and Ofelta received 0.2342857 USDZ.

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
