# Floor app (test version)

Shared floor tracking for Sunsai Creations: one database, a phone number and PIN for each person. **A trial is online** at https://floor-app.sunsai-creations.workers.dev. `TEST_MODE` was taken off it on 31 December 2026, so its orders cannot be replaced with sample data. The older app in the rest of this repository is separate and unchanged.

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

## Putting a change online (only after the owner says yes)

The trial went online on 28 December 2026 through the Cloudflare connector: database `floor-app`, app `floor-app`, secrets `PEPPER` and `SETUP_CODE` (`TEST_MODE` was removed on 31 December 2026; do not send it with an update). The secrets are kept only in Cloudflare. Never replace `PEPPER`, or every PIN stops working. For an update, run any new migrations and then `npx wrangler deploy`, which keeps the secrets. Through the connector instead, send the secrets as bindings of type `inherit`. Include `JIRA_USER` and `JIRA_TOKEN` once they exist, or the update drops them. Last update: 31 December 2026, panel check by bundle with own panels, teams change their own quantities, Rework at ironing, accounts dashboard, sharp order pictures, line by line input and output, new version bar, the login page with photos and the new colours, then Cartons and stickers, with full rights for merchandising and quality and the packing lists for accounts, extra pieces for one size on Cutting entry, then the fabric program with approval, the menu names Order and TNA, orders saved before the PO and sizes come, colours on Add order, then the Order in hand dashboard with delivery dates and prices only owners see, the Fabric program print fix for iPads, the Rope program on its own page, the Order progress ring at its right size, only the person's name beside Login, the login type Owner 3, view only, the change of an OCN number by Owner 1, the Morning email page with its 9:30 clock and the orders that are behind, and Zua, the star that answers floor questions for Owner 1. The steps below are for starting from nothing.

The Cloudflare token needs three account permissions: Workers Scripts Edit, D1 Edit, Account Settings Read. Give it no zone or DNS permission, so it cannot touch sun-sai.com.

1. `npx wrangler d1 create floor-app`, then put its id in `wrangler.jsonc`.
2. `npx wrangler d1 migrations apply DB --remote`
3. Make a secrets file outside the repository with a long random `PEPPER`, a long random `SETUP_CODE` and `TEST_MODE` set to 1. Never use the local test values.
4. `npx wrangler deploy --secrets-file <file>`, so the app never runs without its secrets. Then delete the file.
5. The owner opens the address and makes the first login with the setup code.

To take it offline: `npx wrangler delete`.

## Not done yet

- Production only orders for other factories (`public/job.js`) are in the test copy, not live yet. Going live needs new server text too, because `rules.js` changed.

The weekly backup copy. The morning email is live but sends nothing yet: it needs the secrets `MAIL_KEY` (a Resend key) and `MAIL_TO`, and the cron in `wrangler.jsonc`.

Stickers print through the browser's own print window, one 70 x 50 mm label each. Not yet tried on the real sticker printer.

## Planning pages (from Jira)

Plan summary, Order details, Timeline and Board show the orders and steps kept in
Jira. View only: `src/jira.js` only reads, and nothing in the app can change Jira.
Seen by owners, ERP, the production manager, the fabric manager, the quality manager and merchandising. On the live trial since 28 December 2026. The owner saved the Jira key the same day.

- Settings on the server: `JIRA_URL`, `JIRA_USER`, `JIRA_TOKEN` (secret, view-only key),
  `JIRA_PROJECT`. Without them the pages say that Jira is not connected.
- The key is an Atlassian API token *with scopes*, scope `read:jira-work` only. Such a key works only through
  `https://api.atlassian.com/ex/jira/<cloud id>`, and runs out after at most a year: then make a new one and
  replace `JIRA_TOKEN` in Cloudflare. The owner types `JIRA_USER` and `JIRA_TOKEN` in as secrets there.
- Jira is asked at most about once a minute. If it does not answer, the last copy is shown and marked.
- An order in Jira is an epic named `<order number> / <buyer>`; its tasks are the steps. A task
  not linked to its epic is matched when its name ends with the epic's name.
- An order is linked to the floor when its OCN is the same as the Jira order number.
- `preview/jira-sample.js` has made-up orders. Never put real buyers in the preview: its link is public.
