# Website-LandingPage-01 — StoreForge Single

Landing page for selling **one-product websites** to sellers (StoreForge wine-red theme).
Plain HTML/CSS/JS, no build step.

## Files
| File | What it is |
|---|---|
| `index.html` | The public landing page (hero, how it works, features, pricing, FAQ, order form) |
| `admin.html` | Your admin page: see and manage seller requests |
| `config.js` | Settings: Supabase keys, support email, WhatsApp number, Facebook page link |
| `_headers` | Security headers for Cloudflare |

## How requests work
The order form saves to the `onepage_requests` table in the StoreForge Supabase project.
- Anyone can **send** a request, nobody can read them from the public site.
- Only an account where `is_admin()` is true (your StoreForge super admin) can see, update or delete them on `/admin.html`.
- Statuses: `new → contacted → paid → building → live` (or `cancelled`).

## Change prices or text
Prices are in `index.html` (search for `৳1,499`, `৳2,999`, `৳4,999`) and in `admin.html` (`PRICES`). Keep both the same.
The form's plan buttons are also in `index.html` (search for `plan-pick`).

## Add WhatsApp / Facebook buttons
Fill `WHATSAPP` (e.g. `8801XXXXXXXXX`) and `FACEBOOK_PAGE` in `config.js`, commit and push.

## Deploy on Cloudflare Pages
1. Cloudflare dashboard → **Workers & Pages** → **Create** → **Pages** → **Connect to Git**.
2. Pick the `Website-LandingPage-01` repo.
3. Framework preset: **None**. Build command: *(leave empty)*. Build output directory: `/`.
4. **Save and Deploy**. Every `git push` to `main` redeploys automatically.
