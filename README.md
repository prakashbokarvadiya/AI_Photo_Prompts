# PromptVault — AI Photo & Prompt Gallery

A mobile-first, dark-themed AI Photo & Prompt Gallery built with pure **HTML5**, **CSS3**, **Vanilla JavaScript (ES Modules)**, **Supabase** (Database + Admin Auth), and **ImageKit** (Photo Upload + Photo URL).

## Project Structure

- `index.html` — Public gallery & photo details page (`?photo=<id>`)
- `admin.html` — Protected admin login & dashboard
- `css/style.css` — Mobile-first dark theme styles
- `js/config.js` — Supabase & ImageKit configuration, admin username/email mapping, and categories
- `js/app.js` — Real-time public gallery, search, category filters, details view, copy prompt, and download
- `js/admin.js` — Admin auth, ImageKit photo upload (mobile & desktop), edit, delete, publish/unpublish, and statistics
- `supabase-schema.sql` — Supabase `photos` table, Realtime, and Row Level Security (RLS) policies
- `supabase/functions/imagekit-auth/index.ts` — Supabase Edge Function to securely sign ImageKit uploads for the authenticated admin

## Setup Instructions

### 1. Supabase (Database + Admin Auth)
1. Create a project in [Supabase Dashboard](https://supabase.com/dashboard).
2. Open **SQL Editor → New Query**, paste the contents of `supabase-schema.sql`, and run it.
3. Open **Authentication → Providers** and ensure **Email** is enabled (disable public signups if desired).
4. Open **Authentication → Users → Add user** and create your admin account:
   - **Email:** `him_1319@promptvault.local`
   - **Password:** `@prakash@1310@`
   - *(On `admin.html`, you can sign in directly with Username `him_1319` and Password `@prakash@1310@`.)*
5. Open **Project Settings → API** and copy your **Project URL** and **anon public key** into `js/config.js`.

### 2. ImageKit (Photo Upload + Photo URL)
1. Create an account in [ImageKit](https://imagekit.io/).
2. Open **Developer Options** and copy your **Public Key** and **URL Endpoint** into `js/config.js`.
3. Deploy the `imagekit-auth` Supabase Edge Function so your ImageKit Private Key stays secure on the server:
   ```bash
   supabase secrets set IMAGEKIT_PRIVATE_KEY=your_imagekit_private_key
   supabase functions deploy imagekit-auth
   ```
4. Set `authEndpoint` in `js/config.js` to `https://YOUR_PROJECT_REF.supabase.co/functions/v1/imagekit-auth`.

## Running Locally

```bash
npx --yes serve -l 8080 .
```

- Public Gallery: `http://localhost:8080/index.html`
- Admin Panel: `http://localhost:8080/admin.html`
