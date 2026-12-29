# Floor app: notes for Claude Code

Garment floor tracking app for Sunsai Creations. The owner, Rajkumar, is not a programmer: explain in plain words, and ask before anything goes live, costs money or changes a domain.

## What exists
- `floor-app/` is the shared test version (Cloudflare Worker and D1, real logins). A trial is online at https://floor-app.sunsai-creations.workers.dev (since 28 December 2026, sample orders only, `TEST_MODE` on). Ask before each update of it. See `floor-app/README.md`. Run `npm test` there after any change.
- The rest of this repository is an older, separate app (Next.js, Supabase). Leave it alone unless asked.
- `floor-app/mock-up/floor-app.html` is the original working mock-up in one file (HTML, CSS and JavaScript). There is no server or real login.
- In the mock-up, entries are saved only in each person's browser, in localStorage under the key `floor1`. Keep that format, or convert it, so test entries still load.
- Stages: order entry, cutting, stickers, panel check, printing, after printing, feed to line, line output, checking, final checking, ironing, packing. Orders without printing skip the printing stages.
- Set packs: an order can be a set of different garments, or several of the same garment. The order counts sets; each garment (`o.parts`, with `each` = pieces in one set) is followed in pieces like an order of its own, with the same cutting limit. Packing accepts only full sets. All garments in a set share the same sizes.
- 12 login types with different rights are listed in `RO`. The ERP login (`erp`) sees every screen but changes nothing: changes go through an owner. It does not get staff phone numbers. The quality manager (`qm`) views all orders, production screens and reports, and enters nothing. The fabric manager (`fab`) views only the order list, the dashboard and Planning. The accounts team (`ac`) sees only its own dashboard: for each style, the pieces of each department: order quantity, cutting, panel check, after printing check, line output, checking, final checking, ironing, packing (`accounts()` in `app.js`; an example in the test copy, not live, the owner is still deciding). Owners and ERP start on the dashboard. Menu order: Reports, Order entry, Planning, Production, Masters.
- The look follows the Corbel dashboard the owner chose (black and white): rounded menu on top, dark button strip at the side (bottom on phones), glass cards, light and dark. It is plain CSS in `floor-app/public/style.css`; no React.
- The dashboard shows the morning email details plus the floor reports. The owner had "Where every cut piece is" taken off it.
- Text sizes: title 32, section heading 18, big number 34, body 16, labels 14. Keep these on every screen.
- A loading picture (a shirt being stitched) covers the screen for 3 seconds when the app opens, at login and log out, and for 1 second on each page change (the owner's choice). The lengths are `LOAD_SECONDS` and `PAGE_SECONDS` in `floor-app/public/app.js`.
- Planning (Plan summary, Order details, Timeline, Board) shows the orders and steps from the owner's Jira, view only, for owners, ERP, production manager, fabric manager, quality manager and merchandising. Live on the trial since 28 December 2026. The app must never write to Jira unless the owner agrees first. See `floor-app/README.md`.
- Printing and embroidery: each order, or each garment in a set, has its own work (`o.work`, keys in `WK`), chosen at New order or on Panel check. With two or more printed panels (left and right, front and back) each panel is counted on its own in `o.lane`, and the lowest good count can go to the line. A replaced piece goes back to printing and is checked again (`rp`); entries without `p.re` are from before this and went straight to the line.
- Entry on phones (from the UI UX Pro Max review): short order details, the Save buttons stay above the bottom menu (`.sav`), the reason for a wrong number shows under its box (`near()`), the bottom menu has names, and the phone's Back button goes to the page before (`mark()` and `popstate`).
- Feed to line: several sizes and styles can go to the same line. The chart there shows, for each line, sizes Running or Backup. A person taps a size to change it (entry type `run`, stored in `o.run`, no quantity changes); without a tap a size runs once output is entered. See `lineChart()` in `app.js`.
- Teams save any time and change their own quantities: under Cutting entry (cutting login) and Final checking, Ironing and Packing (packing login) there is a Saved entries list with a Change button (`savedBox()`, rights in `mends()`). It uses the same `fix` entry and rules as Corrections, so the cutting limit stays. Other entries are still corrected by an owner.
- Panel check (live since 29 December 2026): every garment is counted panel by panel, one bundle at a time (the owner chose this, with no button to mark all as good, and had the "whole garment together" way removed). `o.pan` has the names of its panels, 2 to 16, chosen once per garment before counting (front, back, sleeves and extra ones with any typed name, such as a pocket; cut and sew has more in the front). Counts are in `o.bc`, entries `pan`, `bchk`, `bdec`, screen `panel4()`. A short bundle is on hold until the short panels are replaced or not; the lowest panel is the number of full garments and only those go on. The bundle size is fixed once counting starts. Orders already started the earlier way (entry `panel`, no `o.pan`) are finished that way: there, typing Good fills in Damaged (`rest()`).
- Rework at ironing (live since 29 December 2026): Ironing has a Rework column for mistake pieces (`p.w` in `irn`, kept in `o.iRw`). They cannot be packed; "They are fixed, iron them" (`irw`) puts them back in Waiting.
- Order pictures (test copy, not live): the owner adds Excel screenshots, so `shrink()` saves them as sharp as the server's limit allows (`PIC_TRY`, up to 2,400 dots), and the opened picture keeps its own shape; a tap shows its real size (`zoom`).
- Corrections (Masters, owners only): fix or remove an old entry, change order details, cancel an order or bring it back. `correct()` in `rules.js` works the order out again from its first entry under the same rules, so later entries and the cutting limit must still fit. Nothing is deleted from `entries`.

## Direction discussed, not yet done
- Later, perhaps, floor entries marking Jira steps Done. Ask first.
- Real start after the trial week: clear the trial orders and turn off `TEST_MODE`. Ask first.
- A weekly backup copy, kept outside Cloudflare. Place not decided.
- Morning email at 9:30 through Resend. Recipients are not decided.
- floor.sun-sai.com comes later. Do not move or change DNS for sun-sai.com: the company's Microsoft 365 email depends on it.

## Not to change without asking
- The cutting limit and what happens after the full order quantity is cut. The owner started to ask for a change here, then stopped it.
