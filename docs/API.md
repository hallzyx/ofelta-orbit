# HTTP API

[Home](../README.md) / [Documentation](README.md) / HTTP API

Base URL: `http://127.0.0.1:8787/api`. The browser uses `/api` via Vite. Responses are JSON with `Cache-Control: no-store`. See the [client types](../frontend/src/lib/api.ts) and [server handlers](../backend/server.ts).

| Method | Path relative to `/api` | Access | Response |
| --- | --- | --- | --- |
| GET | `/health` | Public | `ok`, `network`, `simulation`, `poolWallets`, `usdzIssuer`, `escrowContract` |
| GET | `/offers` | Public | `offers`: current marketplace rounds, replenished when full or expired |
| GET | `/offers/:id` | Public | `offer`: one round, including historical rounds |
| GET | `/account` | Bearer | `initial`, `available`, `reserved`, `spent`, `penPerUsdz`, `orders` |
| POST | `/checkout` | Bearer + signature | One order, initially `pending` for a new request |
| GET | `/orders/:id` | Bearer | Owner-scoped order, participants and available transaction hashes |

```sh
curl http://127.0.0.1:8787/api/health
curl http://127.0.0.1:8787/api/offers
```

### Checkout contract

`Authorization: Bearer <64 lowercase hex characters>` scopes requests to an opaque local credential. The server uses the SHA-256 hex digest of that token as `owner`. The first accepted purchase binds a signer to the owner.

| Field | Meaning |
| --- | --- |
| `id` | Client-generated UUID; retry the same intent with the same ID |
| `source`, `personal` | Numeric catalog offer ID; `true` starts a new 72-hour group |
| `units`, `name` | Integer from 1 to 24 and a nonblank shop name up to 120 characters |
| `timestamp` | Epoch milliseconds, within four minutes of the server clock |
| `signer`, `signature` | Stellar public key and Ed25519 proof, or `P:`-prefixed P-256 public key and WebAuthn signature |
| `client`, `authenticator` | WebAuthn client data and authenticator data, base64url encoded |

The server recomputes `total = units × price_pen`. The challenge is SHA-256 over the UTF-8 bytes of `JSON.stringify(["OFELTA", owner, id, source, personal, units, total, name, timestamp])`. Do not translate or normalize the signed name. Use the [reference client](../frontend/src/lib/api.ts) rather than handcrafting a passkey assertion.

### Reading an order

- Catalog `goal_units` is the round’s immutable target (`0` for existing shop-count rounds). `supplierLot` is the current template size for a new group. `committedUnits` counts confirmed units, `remaining` is the gap to the active goal, and `availableUnits` is the maximum for a new reservation after accounting for pending transactions. `joinedCount` still counts shops.

- `total` is in PEN; `amountUsdz` is a decimal string. `penPerUsdz` and `feeBps` are the terms for that purchase.
- `hash` identifies a confirmed reservation. `closing` identifies a confirmed settlement or refund. `payout` is populated only after successful settlement and includes `vendor` and `fee` in USDZ.
- `escrow` reports the Soroban `contract` and `order_id` for new rounds or is `null` for legacy or not-yet-created orders. For Soroban orders, `payout` contains the totals for the entire group.
- `participants[].hash` links a confirmed automated Testnet deposit. It is `null` for human entries and older illustrated entries; the current shopper’s own receipt is in the top-level `hash`.
- A successful HTTP request does not imply network finality. Refresh the order until its state changes. [Order state diagram](../ARCHITECTURE.md#browser-to-receipt).
- Error bodies contain `error`. The frontend translates known server messages. `401` indicates missing credentials, `403` a disallowed origin, `404` an unavailable resource, `409` a rejected order, and `500` an unexpected failure. Check history after a timeout before creating another request.
