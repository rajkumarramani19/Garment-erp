# The orb

The owner's voice page. It opens with only the glowing AI orb. Tap it, speak,
and it opens that subject. "Floor app" and "attendance" open those two apps.

All numbers on this page are samples. It is not connected to the ERP, Outlook
or the online store yet.

It is its own page because the Claude phone app gives pages no microphone.

## Who can open it

Only the owner. Cloudflare Access asks for the owner's email and a code, and
`worker.js` checks Access's token again. Set `OWNER_EMAIL`, `ACCESS_TEAM` and
`ACCESS_AUD` as Worker secrets. Until all three are set, nobody can open it.

## Listening

Uses the browser's speech recognition (Safari on iPhone, Chrome elsewhere) in
Indian English. Where that is missing, a typing box appears.
