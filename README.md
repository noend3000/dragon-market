# Dragon Market

**Create. Sell. Connect. Grow.**

An open marketplace for Indonesia, priced in rupiah. Anyone with a Gmail account can buy, open a store, and sell homemade food or other products. Buyers pay sellers directly: the site never takes or holds money.

Built with React, TypeScript, Vite, Tailwind CSS and Supabase. Hosted on Vercel.

## What you need

- [Node.js](https://nodejs.org) 22.12 or newer, and [VS Code](https://code.visualstudio.com)
- Accounts at [Supabase](https://supabase.com), [Google Cloud](https://console.cloud.google.com), [GitHub](https://github.com) and [Vercel](https://vercel.com)

Follow the steps in order.

## 1. Open the project

1. Extract `dragon-market.zip`.
2. In VS Code choose **File > Open Folder** and pick the `dragon-market` folder.
3. Open **Terminal > New Terminal** and run:

```bash
npm install
npm run dev
```

4. Open <http://localhost:5173>. A page called "Connect your Supabase project" is correct at this point.

On Windows, if PowerShell says running scripts is disabled, use `npm.cmd install` and `npm.cmd run dev`, or switch the terminal to Command Prompt.

## 2. Create the database

Use a **new, empty** Supabase project. Don't run this in a project that already holds data for another website.

1. In Supabase, create a project. Singapore is the closest region to Indonesia. Keep the database password somewhere safe; this website never needs it.
2. Open **SQL Editor**, start a new query, and paste everything from `supabase/setup.sql`.
3. Press **Run** once. It either finishes completely or changes nothing.

This creates the tables, security rules, server functions, image storage and starting categories.

<details><summary>Alternative: the Supabase command line</summary>

Use this instead of `setup.sql`, not after it.

```bash
npx supabase login
npx supabase link --project-ref YOUR_PROJECT_REF
npx supabase db push
```
</details>

## 3. Connect the website to Supabase

1. In VS Code, copy `.env.example` and name the copy `.env.local`.
2. Fill in both values. You'll find them in Supabase under the project's **Connect** button, or **Settings > API Keys**:

```
VITE_SUPABASE_URL=https://abcdefgh.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
```

3. Stop the server with `Ctrl+C` and run `npm run dev` again. You should see the homepage and its categories.

An older project may only have an `anon` key. That works too. **Never use a key that starts with `sb_secret_` or is called `service_role`.** `.env.local` is ignored by Git, so it won't be uploaded.

## 4. Turn on Google sign-in

**In Supabase**, open **Authentication > Sign In / Providers > Google** and copy the callback URL. It looks like `https://abcdefgh.supabase.co/auth/v1/callback`.

**In Google Cloud Console:**

1. Create a project called Dragon Market.
2. Open **Google Auth Platform** and complete the branding and audience pages. Choose **External**.
3. Create a client of type **Web application**.
4. Under **Authorized JavaScript origins** add `http://localhost:5173`.
5. Under **Authorized redirect URIs** add the Supabase callback URL you copied.
6. Copy the client ID and client secret.
7. While the app is in testing, only the test users you list can sign in. Publish it from the audience page when you're ready for everyone.

**Back in Supabase:**

1. Paste the client ID and secret into the Google provider, turn it on, and save.
2. Turn the **Email** provider off. Dragon Market only uses Google.
3. Open **Authentication > URL Configuration**. Set the Site URL to `http://localhost:5173` for now, and add `http://localhost:5173/auth/callback` to Redirect URLs.

The Google client secret goes only into Supabase. Never put it in this project.

## 5. Make yourself the administrator

1. Sign in on the website once with your own Gmail address.
2. In the Supabase SQL Editor run this with your address:

```sql
select private.grant_admin('you@gmail.com', 'super_admin');
```

3. Reload the website. **Admin** appears in the menu.

| Role | Can do |
| --- | --- |
| `super_admin` | Everything, including platform settings |
| `moderator` | Reports, users, removing listings, hiding reviews |
| `catalog` | Categories and featured products |
| `support` | View users and orders |

Roles can only be given in the SQL Editor, never on the website. To remove one: `delete from public.admin_roles where user_id = (select id from auth.users where email = 'person@gmail.com');`

## 6. Upload to GitHub

Create an empty repository at <https://github.com/new> named `dragon-market`. Choose Private, and don't add a README. Then, in the VS Code terminal:

```bash
git init
git add .
git status
```

Check that `.env.local` and `node_modules` are **not** listed. Then:

```bash
git commit -m "Dragon Market first version"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/dragon-market.git
git push -u origin main
```

If Git asks who you are, run `git config --global user.name "Your Name"` and `git config --global user.email "you@example.com"`, then commit again. Prefer no commands? In GitHub Desktop, choose **File > Add local repository** and then **Publish repository**.

## 7. Deploy on Vercel

1. In Vercel choose **Add New > Project** and import `dragon-market` from GitHub.
2. Leave the build settings alone: `vercel.json` already has them.
3. Under **Environment Variables** add `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` with the same values as `.env.local`.
4. Press **Deploy** and copy your address, such as `https://dragon-market.vercel.app`.
5. In Supabase, **Authentication > URL Configuration**: change the Site URL to that address, and add `https://dragon-market.vercel.app/auth/callback` to Redirect URLs.
6. In Google Cloud, add `https://dragon-market.vercel.app` to the authorized JavaScript origins.
7. Open the site and sign in.

Every later `git push` deploys by itself. If you change an environment variable, redeploy. If you add your own domain, repeat steps 5 and 6 for it.

Vercel's free Hobby plan is for personal, non-commercial use. Check their current terms before running this as a business.

## 8. Check it before you open to the public

Use two Gmail accounts, one as the seller and one as the buyer:

- [ ] A Google account that isn't @gmail.com is refused
- [ ] Publish a food listing with a photo from a real phone
- [ ] Order it from the second account, accept, record payment, hand over, review
- [ ] Send messages both ways and watch them arrive without reloading
- [ ] Report a listing, then remove it as administrator
- [ ] Look at the site on an iPhone, an iPad and an Android phone

Also have someone who knows Indonesian law review the policies in `src/pages/HelpPage.tsx`, food seller duties, personal data rules, and what a marketplace operator must register. The texts included are a starting point, not legal advice.

## Commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the site on your computer |
| `npm test` | Run the tests, including the security rules, on a temporary Postgres database. Needs no Supabase project |
| `npm run build` | Check types and build for production into `dist` |
| `npm run db:bundle` | Rebuild `supabase/setup.sql` after you add a migration |

## How it's organised

```
src/
  features/      One folder per area: auth, marketplace, products, food, seller,
                 buyer, cart, orders, messaging, reviews, admin
  components/    Shared interface pieces
  layouts/       Header, footer and navigation
  pages/         Home, help and policy pages
  hooks/         Shared data loading and live updates
  services/      Every call to the database, in one place
  integrations/  Supabase connection
  types/ utils/ styles/
supabase/
  migrations/    The database, step by step
  setup.sql      All migrations in one file, for the SQL Editor
tests/           Database, security and unit tests
```

### Where the rules live

The browser is never trusted. Prices, stock, order steps, reviews and admin rights are checked inside Postgres:

- Row Level Security limits who can read each row. See `migrations/20261223000300_security.sql`.
- Orders, messages, reviews and listings change only through functions that check the caller. See `migrations/20261223000200_functions.sql`.
- Stock is taken when the seller accepts, with the rows locked, so two buyers can't get the last item.
- Registration refuses any address that isn't @gmail.com, and treats `a.b@gmail.com` and `ab+x@gmail.com` as the same mailbox.

### Changing the database later

Don't edit the existing migrations once they've run. Add a new file in `supabase/migrations` with a later number, run only that file in the SQL Editor (or `npx supabase db push` if you use the command line), then run `npm run db:bundle` and `npm test`.

## If something goes wrong

| What you see | What to do |
| --- | --- |
| "Connect your Supabase project" | `.env.local` is missing or still has placeholder values. Restart `npm run dev` after editing. On Vercel, add the variables and redeploy |
| `redirect_uri_mismatch` from Google | The redirect URI in Google Cloud must be exactly the Supabase callback URL |
| Sign-in returns to the wrong address | Fix the Site URL and Redirect URLs in Supabase |
| "New accounts need an @gmail.com address" | The account isn't Gmail, or that mailbox already has an account |
| "This didn't load" on the homepage | Run `supabase/setup.sql`, and check that both environment values come from the same project |
| Port 5173 is already in use | Close the other terminal running `npm run dev` |

## Known limits

- The interface is in English only.
- Notifications appear on the website. Email notifications aren't included.
- Order cutoff times, available days and preorder dates are shown to buyers but don't block an order. The seller decides.
- Photos uploaded and then abandoned before publishing stay in storage.
- People can't delete their own account yet. Someone with orders can't simply be deleted in Supabase either, because the other person's order history depends on it.
- Registration and certificate numbers are never verified. The site says so next to each one.
