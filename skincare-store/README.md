# Skin care store dashboard

A private dashboard for the skin care Shopify shop: sales, best sellers, profit
and orders. Built with Next.js, Supabase (login only) and Tailwind CSS. It is
separate from the garment ERP in the parent folder and shares no code, login or
data with it.

**Shopify is not connected yet.** Product names, prices and photos are
copied from the shop's website; every order, cost, total and Instagram
figure is invented. All data
comes through `src/lib/store/source.ts`; connecting Shopify means replacing the
functions there.

## Shipping labels

`/shipping` prints 4 x 6 inch labels. The sender line and heading start as set in
`src/lib/store/config.ts` and can be changed on `/settings` (saved per device for now), along with the default courier and its tracking page. Courier names and tracking IDs typed there are kept
only until the page is reloaded; saving them comes with the Shopify connection.

`/design-preview` shows the Corbel dashboard design by Code and Chill
(`src/components/ui/corbel-sales-dashboard.tsx`) with its own built-in demo data.
It is not connected to the store. Check the author's licence terms before using
it for the live dashboard.

## Setup

1. Create a new Supabase project for this app.
2. In Authentication, turn off new user sign-ups. **Do this before connecting
   real data**: anyone who can create an account can see the dashboard.
3. Under Authentication -> Sign In / Providers, turn on **Phone**. People sign in
   with a phone number and password.
4. Add a user for each team member, with their number (such as `+919876543210`),
   a password, and the number marked as confirmed so no SMS is needed.
   Then make the owner the admin, in the SQL editor (number without the `+`):
   `update auth.users set raw_app_meta_data = raw_app_meta_data || '{"role":"admin"}' where phone = '919876543210';`
   "Forgot password" tells the admin, who sets a new password in Settings -> Team.
   An admin who forgets their own password resets it in Supabase.
5. Copy `.env.example` to `.env.local` and fill in the values.
6. Run `npm install`, then `npm run dev`, and open http://localhost:3000.

To deploy on Vercel, import the repository as a new project, set **Root
Directory** to `skincare-store`, and add the environment variables.

## To check once Shopify is connected

Order transit (asked for by the owner): show where each parcel is, such as in
transit or delivered, in the dashboard and to customers on the website.

- Does Shopify give a transit status for ST Courier parcels, or only the
  tracking ID and link?
- If not, does ST Courier offer an API or automatic updates to business
  customers? A tracking service that covers ST Courier is the other option;
  check its price first.
- Until one of these is confirmed, the app only links to the courier's page.

## Credits

State map adapted from [@svg-maps/india](https://github.com/VictorCazanave/svg-maps)
by Victor Cazanave (CC BY 4.0).
Label font: Caladea (SIL Open Font License 1.1, see `public/fonts/OFL.txt`).
