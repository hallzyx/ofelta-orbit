# Architecture

[Home](README.md) / [Documentation](docs/README.md) / Architecture

New marketplace rounds use **one Soroban escrow order per supplier lot**. The browser authorizes the purchase, the backend coordinates it, and the contract holds and distributes the test USDZ. Start with the [live receipts](docs/TESTING.md#live-supplier-lot-verification), or [inspect the same order with Stellar CLI](contracts/ofelta-pooled/README.md#inspect-the-live-order-without-submitting).

```mermaid
flowchart LR
  Shop["Shopkeeper"] --> UI["React marketplace"]
  UI -->|"Passkey or browser-key approval"| API["Node.js API"]
  API <-->|"capacity, order mapping and signed envelopes"| DB[("SQLite")]
  API -->|"create_unit_order, commit_credit, close_order"| Escrow["Soroban escrow · Stellar Testnet"]
  Escrow -->|"mint, deposit, pay or refund"| USDZ["USDZ Stellar Asset Contract"]
  API -->|"confirmed receipts and progress"| UI
```

On Dokploy, Nginx serves the browser app and forwards `/api` to Node.js. Local Vite uses the hosted API by default, with an opt-in [isolated API](README.md#run-locally).

## Browser to receipt

1. **Authorize and reserve capacity.** The [checkout client](frontend/src/lib/api.ts) asks for one passkey or browser-key approval. The [API](backend/server.ts) verifies the signed intent, checks available credit, and counts both confirmed and pending units against the lot inside a SQLite transaction. One active order per owner per round is allowed; retrying the same request ID does not buy twice.
2. **Create the order and deposit.** The [escrow client](backend/escrow.ts) provisions the instance for the deployment’s USDZ issuer and stores the mapping from marketplace round to on-chain order. Each `commit_credit` invocation issues test USDZ to a backend-managed shop account and moves it into escrow atomically. The browser’s passkey approves checkout; it does not fund the deposit from the passkey wallet.
3. **Show confirmed progress.** The backend retains the signed envelope before submitting, then adds the deposit to the room only after Stellar confirms it. The first confirmed buyer activates the automated shops. Each uses its own reusable test account and gets an individual explorer link. A filled lot can be replaced in the catalog while the original order remains in history.
4. **Close at the deadline.** The backend resolves the round’s pending deposits and invokes `close_order` after the ledger deadline. Soroban checks the number of units: a full lot pays the distributor and treasury; an incomplete lot refunds the recorded shop accounts. The app releases each refunded buyer’s simulated credit.

```mermaid
stateDiagram-v2
  [*] --> pending: API accepts reservation
  pending --> held: Soroban deposit confirmed
  pending --> failed: Rejected or expired
  held --> settled: Deadline reached and lot filled
  held --> refunded: Deadline reached with units missing
  failed --> [*]
  settled --> [*]
  refunded --> [*]
```

These are **app purchase states**. The on-chain order stays `Open` even after reaching the goal and changes to `Executed` or `Refunded` only when closing succeeds. On restart, the worker reconciles by the stored transaction hash before resubmitting an envelope. A failed close leaves the app purchase held for retry.

## Source of truth

| Question | Authority | Where to inspect |
| --- | --- | --- |
| What is the goal? | The supplier lot is stored per round and recorded in Soroban. | `offers.goal_units` and [`get_unit_target`](contracts/ofelta-pooled/README.md#inspect-the-live-order-without-submitting) |
| What can I reserve right now? | SQLite accounts for purchases still pending confirmation. | [`availableUnits` in the HTTP API](docs/API.md#reading-an-order) |
| Did the funds move? | Stellar Testnet confirms the deposit or closing; the app displays the matching hash. | [Live receipts and isolated closing tests](docs/TESTING.md) |
| Who controls the test funds? | The backend signs for the issuer and shop accounts. SQLite stores demo keys and signed envelopes. | [Trust boundaries](SECURITY.md) |

## Contract rules by round type

- **Current supplier lots:** the price is fixed, the goal is the sum of confirmed units, and overfilling is rejected. The limit of 12 shop accounts bounds closing work; it is independent of the lot size.
- **Earlier marketplace rounds:** existing Soroban rounds retain their original shop-count rule and contract. Classic Stellar purchases from before the escrow integration keep their original settlement path.
- **Standalone tiered contract:** distinct shops select the tier; any excess above the final tier price is refunded. The landing calculator illustrates that model, not the price formula used by current catalog rounds.

The backend converts the catalog’s unit price using the demo rate **1 USDZ = S/3.50** and records seven-decimal USDZ amounts. A successful Soroban close takes **1% of the group total**, rounded down once in atomic units. There is no commission on a refund.