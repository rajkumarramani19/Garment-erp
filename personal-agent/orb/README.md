# The orb

The owner's voice page. It opens with only the glowing AI orb. Tap it, speak,
and it opens that subject. "Floor app" and "attendance" open those two apps.

## Where the numbers come from

- `data.js`: orders and production from the Floor app, people from the Staff
  Attendance app. It reads their two D1 databases and only ever runs SELECTs.
  The stage and "behind" rules follow the Floor app's own; late TNA steps from
  Jira are not included.
- `zua.js`: Zua, the factory floor head. It turns those numbers into a report
  for Jia: today, deliveries and what needs the owner. Zua and Jia decide
  nothing. Fabric and rope program changes that wait in the Floor app are
  passed up, and the owner says yes or no in the Floor app itself.
- `news.js`: public news feeds.
- `outlook.js`: mails and meetings, read only. Each device signs in once. The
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
every minute. When the team asks for a correction that needs approval, Jia
says it once and the tab shows how many wait. With the page closed there is no
notification.
