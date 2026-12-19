# StoreForge Landing Pages

A landing-page builder for Bangladeshi Facebook sellers, in the StoreForge wine-red style.
Sellers sign up (7-day free trial), pick a Bangla template, edit sections, publish, and take Cash on Delivery orders.

**Live:** https://landing-page-01-eav.pages.dev · **App:** `/app` · **Product pages:** `/p/<link>`

## What's inside
- **Marketing page** – `public/index.html` (plain HTML, served at `/`)
- **App** – React + Vite + TypeScript + Tailwind (`app.html`, `src/`)
  - Sign up / log in / reset password (email)
  - Dashboard, Orders (status, bulk update, CSV, fraud check, courier booking), Incomplete orders, Reports
  - Landing pages with a **section editor** (17 section types, live phone/desktop preview, autosave) and 5 templates
  - Products, Images (auto-compressed uploads), Settings, Billing (bKash Send Money + TrxID), Use on Facebook guide
  - Public page `/p/:slug` with Bangla COD order form, delivery areas, incomplete-order capture, Facebook Pixel
- **Super admin panel** – separate area at `/admin`: Overview, Sellers (paid / trial / not paid filters, seller detail), Payments (approve bKash), Landing pages (take offline), All orders, Announcements, Platform settings
- **Database** – Supabase project `storeforge-pages` (`supabase/migrations`). Prices are worked out on the server; RLS keeps every seller's data private; secret keys are never readable from the browser.
- **Edge Functions** – `courier` (Steadfast & Pathao booking, status, Pathao fraud check) and `capi` (Facebook Conversions API Purchase, de-duplicated with the Pixel).

## Run locally
```
npm install
npm run dev        # open http://localhost:5173/app.html
```

## Deploy (Cloudflare Pages)
Build command `npm run build`, output directory `dist`. `public/_redirects` sends `/app/*` and `/p/*` to the app.

## Make yourself super admin
Sign up in the app, then in Supabase SQL editor:
```sql
update public.profiles set is_admin = true where id = (select id from auth.users where email = 'you@example.com');
```
Then open `/admin` → Platform settings and add your bKash number.
