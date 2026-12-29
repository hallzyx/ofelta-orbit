# USDZ settlement · V2 verification record

[Home](../README.md) / [Documentation](README.md) / Settlement

## Verified settlement on Stellar Testnet

**Result:** On December 29, 2026, order 1 on the current V2 deployment reached `Executed`. One test participant deposited **1 USDZ**. Closing paid **0.99 USDZ to the distributor** and **0.01 USDZ to Ofelta** in the same transaction. This was a standalone contract smoke test; the web marketplace uses classic Stellar payments.

| Network action | Transaction | Confirmed (UTC) | Ledger |
| --- | --- | --- | --- |
| Deploy V2 | [Deployment](https://stellar.expert/explorer/testnet/tx/cb5ab8be9cb791f200dbb78402e4bbfae44d91a935892f8d36c2a3fd531da036) | 2026-12-28 21:58:31 | 6494290 |
| Create order with a one-shop minimum | [Create order](https://stellar.expert/explorer/testnet/tx/ad7f72251eb65a402a5c3a05cdc0d5f4b44f453b1ce61ba179953e8e9252ef5f) | 2026-12-29 17:53:06 | 6508625 |
| Deposit 1 USDZ | [Commit](https://stellar.expert/explorer/testnet/tx/a58754df1e22c64505a23962f3414c180f9b31742cfc254f2d17566fa0ab56b3) | 2026-12-29 17:53:11 | 6508626 |
| Close and split the payment | [Settlement](https://stellar.expert/explorer/testnet/tx/bb96b2d5514739a3c9cef6ef85d908be3ad02e8b11a78cb54facfb5150fd34b2) | 2026-12-29 17:53:46 | 6508633 |

## Deployment manifest

| Public identifier | Testnet value |
| --- | --- |
| [Contract](https://stellar.expert/explorer/testnet/contract/CCDELLETL34HTDKI3DWHJOE2X6XEHZND7HOO652OACQFIO2UMWDO6V5T) | `CCDELLETL34HTDKI3DWHJOE2X6XEHZND7HOO652OACQFIO2UMWDO6V5T` |
| WASM SHA-256 | `b7427e1ad3b9b70a207b792bc0cd8677427a748738f174fe2285a3046ea0af33` |
| USDZ issuer | `GAT3ZHKSNSIHPSWO4UWSVKBQA6PADP27KWBMFYPJBZNTDKZCWTVXPDV2` |
| Stellar Asset Contract | `CAFVEUGCES3GCSWTLR6P2YKJ4LI3VQE3SFRTVFIA5Q2SW4XCUQBZUJIS` |
| Operator | `GATDWJ4KQSPP2SRREX6ZEXDW5ATVNEEEUZN6AX2LIWMEFZQXJF6BURTP` |
| Treasury | `GBRQ3DMXRSZ3KA54K2MVU6ZIRG5NAUQ6HAT6XO2WP5GXIKULN5NE6O7U` |

The `payout` event fields are `(order_id, gross, net, fee)`. The recorded values were `(1, 10000000, 9900000, 100000)` in seven-decimal atomic units. Cross-check the two token transfer events and the final `Executed` state.

## Fee and refund rules

The contract deducts 100 basis points from the achieved price multiplied by total units. It rounds the fee down once in atomic units and pays the remainder to the distributor. Excess deposits go back to participants before the split. An incomplete or cancelled order returns every deposit with no commission.

The [web service](../backend/README.md) uses classic Stellar payments instead. It applies the same rule **per reservation**, so rounding can differ slightly from an aggregate contract order. Purchases created before the fee migration retain a zero fee. The web flow does not submit to the address above.

## Internal review

[Native tests](../contracts/ofelta-pooled/contracts/ofelta_pooled/src/test.rs) cover invalid tiers, operator and asset checks, authorization, duplicate and late commitments, cancellation, full refunds, tier discounts, repeated settlement, the 12-shop limit and rollback when the treasury cannot receive funds. The maximum batch was tested locally, not on public Testnet.

[The isolated integration test](../backend/integration.test.ts) independently checks the web flow against Horizon, including recipient accounts, amounts, restart and refunds. [Commands](TESTING.md) · [Read the deployed policy](../contracts/ofelta-pooled/README.md) · [Limits and risks](../SECURITY.md)

Testnet data can expire or be reset. The identifiers above describe this deployment, not a guarantee of future availability.
