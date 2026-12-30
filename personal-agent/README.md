# My Agent

A private, installable web app for the factory owner. It reads the ERP's
Supabase data, plans the day, shows where each order is stuck and its next
step, speaks a briefing, and answers spoken questions. It changes no ERP data.

## Who can open it

Only the Supabase user whose email equals `OWNER_EMAIL`. Other ERP users are
signed out again. Also turn off new sign-ups in Supabase (Authentication
settings): the ERP's database rules give every signed-in user full access.

## Run and deploy

```bash
cp .env.example .env.local
npm install
npm run dev
```

On Vercel, create a second project from the same GitHub repository, set its
Root Directory to `personal-agent`, and add the variables in `.env.example`.
Open the site on a phone and choose "Add to Home Screen" to install it.

## Notes

- Data reloads every 5 minutes.
- Browsers speak only after a tap. "Ask" needs Chrome, Edge or Safari,
  microphone permission and HTTPS; the browser's speech service turns the
  audio into text.
- Answers come from fixed rules in `src/lib/brief/flow.ts`, not AI. An order is
  "behind" when its ship date or a milestone has passed, or it has had no
  production entry for 3 days.
- `src/lib` starts from the ERP's files of the same name. When the ERP's
  database schema changes, update them here too.
- Not built yet: Outlook mail and calendar, Gmail, WhatsApp, attendance, news.
