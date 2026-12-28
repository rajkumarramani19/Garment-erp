# Floor app (test version)

Shared floor tracking for Sunsai Creations: one database, a phone number and PIN for each person. **It is not online.** The older app in the rest of this repository is separate and unchanged.

## Try it on a computer

```bash
cd floor-app
npm install
cp .dev.vars.example .dev.vars
npm run dev
```

Open http://localhost:8787, make the first owner with the setup code from `.dev.vars`, then tap **Load sample data** twice. `npm test` runs the checks.

To only look at it, `npm run preview` packs everything into one file, `preview/floor-app-test.html`, with sample data and no server.

## How it is built

- `public/rules.js`: stages, rights and balances. Both the screens and the server use it.
- `public/app.js`, `public/style.css`: the screens, taken from `mock-up/floor-app.html`.
- `src/worker.js`: the server (Cloudflare Worker). It checks the login, the rights and every quantity again before saving.
- `migrations/`: the database (Cloudflare D1). `entries` keeps who entered what and when, and how the order looked before.

Orders keep the mock-up's `floor1` format. `convert()` in `rules.js` loads old test entries.

## Good to know

- Entering is limited by login on the server. Viewing is limited only by which screens are shown: every login receives all order quantities. Phone numbers go only to owners.
- PINs are stored as a keyed hash (`PEPPER`). If `PEPPER` changes, every PIN must be set again.
- Five wrong PINs lock that number for 15 minutes, then longer each time. A new PIN from an owner unlocks it.
- The factory day is India time.
- Leave `TEST_MODE` out for real use: it lets owners replace all orders with sample data.

## Putting the test online (only after the owner says yes)

The Cloudflare token needs three account permissions: Workers Scripts Edit, D1 Edit, Account Settings Read. Give it no zone or DNS permission, so it cannot touch sun-sai.com.

1. `npx wrangler d1 create floor-app`, then put its id in `wrangler.jsonc`.
2. `npx wrangler d1 migrations apply DB --remote`
3. Make a secrets file outside the repository with a long random `PEPPER`, a long random `SETUP_CODE` and `TEST_MODE` set to 1. Never use the local test values.
4. `npx wrangler deploy --secrets-file <file>`, so the app never runs without its secrets. Then delete the file.
5. The owner opens the address and makes the first login with the setup code.

To take it offline: `npx wrangler delete`.

## Not done yet

Going online, the morning email, printing on the sticker printer.
