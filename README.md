<p align="center"><img src="frontend/public/favicon-ofelta.svg" width="68" alt="Ofelta storefront"></p>

# Ofelta · Buy together, pay less

![Stellar Testnet](https://img.shields.io/badge/Stellar-Testnet-142350) ![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6) ![Runtime](https://img.shields.io/badge/Node.js-22.18%2B-357444) ![Languages](https://img.shields.io/badge/UI-ES%20%2F%20EN-1B41C9) ![Stage](https://img.shields.io/badge/Hackathon-MVP-FFDC49)

**Ofelta helps neighborhood shops in Peru reach wholesale prices together.** Rosa needs one case of sunflower oil. Buying it alone costs S/52. In the demo, shops that fill a ten-case supplier lot get the same case for S/41. Rosa saves S/11 without tying up her cash in extra inventory.

[Run locally](#run-locally) · [Dokploy](#deploy-the-testnet-demo-on-dokploy) · [Demo script](docs/DEMO.md) · [Architecture](ARCHITECTURE.md) · [Settlement evidence](docs/liquidacion-usdz-v2.md) · [All docs](docs/README.md)

**Live Soroban contract (Stellar Testnet):** [`CCUJWUVHO7LOBTZEZUNYT4FT2VWV75DP4ZUBQZVDFXX2NWZFESZBLPIU`](https://stellar.expert/explorer/testnet/contract/CCUJWUVHO7LOBTZEZUNYT4FT2VWV75DP4ZUBQZVDFXX2NWZFESZBLPIU) · [Check deployed API](https://ofelta.arroz.dev/api/health)

**Verified on the public demo:** [canned-fish order #1](docs/TESTING.md#live-supplier-lot-verification) reached its five-case target with three accounts. [Buyer: 3 cases](https://stellar.expert/explorer/testnet/tx/c5d40d8335d624aac5974f9eae53798576648c71b9f1af2b60a6ff3048eb00f2) · [Demo shop: 1 case](https://stellar.expert/explorer/testnet/tx/c172641da3eea2f3e00f69e57f41ea61436e6d00b1990f0f68eca3b27e823d71) · [Demo shop: 1 case](https://stellar.expert/explorer/testnet/tx/2c29da60f3f6a72d2d24366e4e0943d992ea0136479d2a3e96f7724455086f65).

![Ofelta’s English landing page showing the group buying proposal](docs/images/landing-en.webp)

## What to review in two minutes

New marketplace rounds use fixed supplier lots: **10 cases of oil, 5 cases of canned fish, and 20 packs of water**. Soroban counts reserved units, rejects overfilling, and settles or refunds at closing. Existing rounds keep their original terms. The [live Dokploy verification](docs/TESTING.md#live-browser-verification-dokploy) links five deposits from five distinct accounts in the original shop-count oil order and records what was verified before closing. The [original V2 verification record](docs/liquidacion-usdz-v2.md) is a separate historical smoke test.

| Question | Where to look |
| --- | --- |
| Why build this? | [Five-slide pitch](frontend/src/pages/PitchPage.tsx) · [PRODUCE, August 2026](https://www.producempresarial.pe/wp-content/uploads/2026/09/PPT_-Bodegueros_2025_04.08.2026_rev.pdf) reports **403,412** formal shops in 2025. This is market context, not Ofelta adoption. |
| What does a shopkeeper do? | [Browse offers](frontend/src/pages/OfertasPage.tsx), join an open round or start a group, reserve funds and follow the [order room](frontend/src/pages/SalaPage.tsx). |
| What actually moves on Stellar? | [The server](backend/server.ts) sends an authenticated deposit for each shop to the round’s Soroban escrow. The contract pays the distributor at closing or returns the full deposits. [Testnet integration test](backend/integration.test.ts). |
| What runs on Soroban? | [The Rust contract](contracts/ofelta-pooled/) escrows deposits, applies fixed catalog prices or standalone price tiers, and splits proceeds. |
| How does Ofelta earn revenue? | On a successful new purchase, the distributor receives the final amount less a **1% commission**. No added buyer fee. No commission on refunds. |
| What is simulated? | The starting S/3,000 credit, automated shops and fulfillment. The automated accounts submit verifiable Testnet deposits after the first confirmed shopper. **No real money or deliveries.** [Trust boundaries](SECURITY.md). |

## Run locally

Use **Node.js 22.18+**, pnpm 10 and internet access. By default the local frontend proxies to the [Dokploy demo](https://ofelta.arroz.dev), sharing its USDZ issuer, orders and Soroban instance. No API key or seed file is required.

```sh
cd frontend
pnpm install --frozen-lockfile
pnpm dev
```

Open [the pitch](http://localhost:5173/PPT), [the landing page](http://localhost:5173/) or [the marketplace](http://localhost:5173/bodega/ofertas). Use `localhost` for passkeys. The browser’s primary language selects Spanish for `es` and all `es-*` locales, English otherwise. Use **ES / EN** in the landing header to choose a language for the marketplace and pitch. Prices remain in Peruvian soles.

For an **isolated** local API, use the checked-in, verified WASM. Run `npm ci && npm start` in `backend/`, then set `OFELTA_API_ORIGIN=http://127.0.0.1:8787` in `frontend/.env.local` before starting Vite. That API creates its own Testnet issuer and escrow if its SQLite volume is fresh.

> **First run:** Creating a Testnet account or trustline can take time. A pending order is not a receipt. Check **My orders** before trying again. Keep `backend/data.sqlite` local: it contains test keys and order history.

## Deploy the Testnet demo on Dokploy

1. Create a **Docker Compose** application from this repository. Select `main` and set the Compose path to [`./compose.yaml`](compose.yaml).
2. Set `PUBLIC_ORIGIN=https://ofelta.example.com` in the Compose environment, replacing the example with your exact public origin. Use HTTPS for passkeys. Redeploy after changing it.
3. In **Domains**, route the hostname and path `/` to service **frontend**, container port **8080**, with HTTPS enabled. Traefik handles public ports. Leave **backend** private.
4. Open `/api/health` on that domain and check for `"ok":true` and `"network":"testnet"`. Then open `/PPT` or `/bodega/ofertas`. `escrowContract` is populated after the first new Soroban round. Set `LOCAL_DEMO_ORIGIN` only if your local Vite origin differs from `http://localhost:5173`.

Both services use only `expose`. [Nginx](frontend/nginx.conf) serves the SPA and proxies `/api/` to `backend:8787`. Keep one backend replica and retain the `ofelta-data` volume across redeploys. It holds SQLite history and Testnet keys at `/data/data.sqlite`. A fresh volume starts a separate demo with its own issuer; the local database is excluded from the image.

## Verify the project

| From | Command | Checks |
| --- | --- | --- |
| `frontend/` | `pnpm typecheck` · `pnpm lint` · `pnpm build` | TypeScript, oxlint, production bundle |
| `backend/` | `npm run typecheck` · `npm run lint` | API and test types, server lint |
| `backend/` | `npm run test:testnet` | Isolated database, live Testnet transfers, duplicate handling, restart and refunds |
| `contracts/ofelta-pooled/` | `cargo test --locked` | Native Soroban tests, including rollback and payout rules |

See [testing and troubleshooting](docs/TESTING.md) for prerequisites and expected results. The contract toolchain is needed only to modify or rebuild the escrow.

## Project map

- [Frontend](frontend/README.md) — routes, browser language, account access and presentation controls.
- [Backend](backend/README.md) — local configuration, persistence and the [HTTP API](docs/API.md).
- [Soroban](contracts/ofelta-pooled/README.md) — build, order lifecycle, deployment and read-only verification.
- [Architecture](ARCHITECTURE.md) — service boundaries, state transitions and data ownership.
- [Documentation index](docs/README.md) — current guides, design history and the original USDC prototype.
