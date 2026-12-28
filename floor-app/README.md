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

## Not done yet

Going online, the morning email, printing on the sticker printer.
