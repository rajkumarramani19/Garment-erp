# The orb

The owner's voice page. It opens with the glass orb and four small buttons. Put the mouse on one, or on a symbol, for a small pop-up of what is inside. Tap the orb, speak,
and it opens that subject. "Floor app" and "attendance" open those two apps.
"Factory", "orders" or a section such as "sewing" open the one factory screen:
people, sections, what was made, and every order with its delivery date.
On its left, "People today" and "Running orders" open and close by touch or voice.

## Where the numbers come from

- `data.js`: orders and production from the Floor app, people from the Staff
  Attendance app. It reads their two D1 databases and only ever runs SELECTs.
  The stage and "behind" rules follow the Floor app's own; late TNA steps are on
  the Jira screen instead.
- `zua.js`: Zua, the factory floor head. It turns those numbers into a report
  for Jia: today, deliveries and what needs the owner. Zua and Jia decide
  nothing. Fabric and rope program changes that wait in the Floor app are
  passed up, and the owner says yes or no in the Floor app itself.
- `jira.js`: the TNA steps of each open order from Jira (this file only reads). It needs the
  plain variables `JIRA_URL`, `JIRA_PROJECT` and `JIRA_SITE` and the secret
  `JIRA_TOKEN` (and `JIRA_USER` if the Jira email is not `OWNER_EMAIL`).
- `tna.js`: new TNAs. Zua finds each style whose fabric program is saved in the Floor
  app but that has no order in Jira. Jia asks with a small pop-up in the right corner
  and one alert, and the `tna` view ("For you") shows everything that waits. Only the
  owner's tap on "Create in Jira" makes the order and its steps. The dates follow a
  70 day pattern, and each step goes to the person who has it in the newest order.
  `JIRA_TOKEN` needs permission to create work items.
- The `jira` view in `index.html`: a black board with every open order on the next two
  weeks (one week on a phone). Touch a style for all its steps.
- `scene.src.js`: the moving sea of light on the first screen and the 3D hologram factory.
  Only the labels are real numbers; the machines and people in it are a drawing. Where a
  device has no WebGL, the factory shows as a dial. After a change, build it again:
  `npm i --no-save three@0.188.0 esbuild@0.28.2 && npx esbuild scene.src.js --bundle --minify --legal-comments=inline --outfile=public/scene.js`
- The `gantt` view in `index.html`: every open order from Jira on one calendar, say
  "TNA" or "Gantt chart", or touch "TNA chart, all styles" in the Jira view. It opens as a road, one lane for each style with the next delivery in front; "Full chart" shows every date.
- `risk.js`: the morning brief, red, orange or green for each order, from Jira, the
  Floor app and attendance. It goes out as an alert at 9:00 India time.
- `news.js`: public news feeds.
- `outlook.js`: every mail folder, whole mails as plain text and the calendar by
  month, read only: nothing is sent, moved or marked read. Each device signs in once. The
  sign-in is kept encrypted in that browser's cookies, not on a server.
- The online store is not connected, and the page says so.

It is its own page because the Claude phone app gives pages no microphone.

## Who can open it

Only the owner. Cloudflare Access asks for the owner's email and a code, and
`worker.js` checks Access's token again. Set `OWNER_EMAIL`, `ACCESS_TEAM` and
`ACCESS_AUD` as Worker secrets. Until all three are set, nobody can open it.

## Listening

Uses the browser's speech recognition (Safari on iPhone, Chrome elsewhere) in
Indian English. Where that is missing, a typing box appears.

## Setting up

Bindings: D1 `FLOOR` (floor-app) and `STAFF` (staff-attendance), and `ASSETS`.
Outlook also needs the secrets `COOKIE_KEY` (any long random text), `MS_TENANT`,
`MS_CLIENT_ID` and `MS_CLIENT_SECRET`, from a Microsoft Entra app registration
with the web redirect address `https://<this page>/outlook/done` and the
delegated permissions User.Read, Mail.Read and Calendars.Read.

## Voice

`voice.js` speaks Jia's answers with the ElevenLabs voice Ananya (Indian
English). It needs the secret `ELEVENLABS_API_KEY`, limited to Text to Speech.
Ananya is a Voice Library voice, which ElevenLabs allows by API on paid plans
only. Without the key, or on any refusal, Jia uses the device's own voice.

While the page is open, also behind other windows, it looks for new numbers
every minute. When the team fills in a pre-costing or asks for a correction that needs approval, Jia
says it once and the tab shows how many wait.

## Alerts

With the page closed, `push.js` checks every minute (cron `* * * * *`) and sends
each device one alert per new correction or pre-costing that waits for the
owner (the approval itself is given in the Floor app), and one when the status of a Jira step
or order changes. The owner turns alerts on per device,
on the Factory floor or Zua screen. iPhone and iPad need the Home Screen icon.
It uses Jia's own D1 database (binding `JIA`, tables in `schema.sql`) and the
secret `PUSH_KEY`, a P-256 private key as JWK. Without them alerts are off.
