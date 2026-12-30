# Demo guide

[Home](../README.md) / [Documentation](README.md) / Demo

Start the [frontend](../README.md#run-locally). It uses the hosted API unless you override it. Use **ES / EN** on the [landing page](http://localhost:5173/) to choose your recording language, then open [the pitch](http://localhost:5173/PPT). The choice persists across both pages.

## Opening pitch · about 48 seconds

| Slide | Point | Time |
| --- | --- | ---: |
| 1 | Rosa has one bottle left. She needs a case of oil. | 8 s |
| 2 | Buying extra to obtain a discount ties up cash needed for other stock. | 10 s |
| 3 | PRODUCE counted 403,412 formal shops in 2025. What if they combined orders? | 10 s |
| 4 | Several shops fill a ten-case oil lot. Rosa orders one case and saves S/11. | 11 s |
| 5 | A group that falls short gets its money back. Open the marketplace. | 9 s |

Use **← / →**, **Space**, **Home**, **End**, touch swipes or the on-screen controls. **Ctrl + .** toggles notes. Choose **Pop out notes** and record just the presentation tab to keep the script private. Allow pop-ups if needed. The [speaker script](../frontend/src/pages/PitchPage.tsx) changes with each slide.

## Show two purchases

**Join an offer.** Select sunflower oil → **Join this offer** → enter a shop name. Create a passkey with two approvals, or choose **Continue without a passkey**. Select two cases and review S/82. After a successful reservation, open the receipt and the Stellar link. For a new account the available credit is now S/2,918.

**Start a group.** Return to offers → **Start a group** → select water → reserve one pack for S/31. The personal group starts with your shop and lasts 72 hours. With both orders held, **My account** shows S/113 reserved and S/2,887 available. Both purchases appear in **My orders**; only the second appears in **My groups**.

| Catalog example | Supplier’s lot | Regular / group | Duration |
| --- | ---: | ---: | ---: |
| Sunflower oil · 12 bottles per case | 10 cases | S/52 → S/41 | 48 h |
| Water · 6 bottles per pack | 20 packs | S/38 → S/31 | 96 h |
| Canned fish · 24 cans per case | 5 cases | S/64 → S/52 | 30 h |

**Explain the timing.** Automated shops use reusable Testnet accounts. The first confirmed shopper starts their deposits; a new deployment may take longer while the accounts and trustlines are set up. Open **View test contributions on Stellar** in the room for the individual receipts. The goal is the number of units reserved, so orders of 4 + 3 + 3 cases can fill the oil lot. A full lot is not a payout. The old round remains in history while a new one appears in the marketplace. The room links the escrow contract and each confirmed deposit. The backend invokes closing at the deadline; to see a full lifecycle without waiting days, use the [isolated backend test](TESTING.md). Do not change the demo database to speed up the clock.
