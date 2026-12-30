# Aurelia Estates — Multi-Project Luxury Real Estate Website

Static HTML5, CSS3, Vanilla JavaScript, and Three.js r128 luxury real estate platform ready for GitHub and Vercel. No build step, no framework, no client-side dependencies beyond the locally hosted Three.js r128.

## Architecture & Routes

- `/` — Flagship homepage (`index.html`): hero film (`assets/film.mp4`), 4-scene scroll-scrubbed walkthrough (`assets/s1.mp4`–`s4.mp4`) with a sequential film mode on touch/small screens, 20-floor selector, 2.2× room magnifier lens (`assets/v1.jpg`–`v5.jpg`), personalized Canvas API invitation card with JPEG download, HD video lightbox gallery (`assets/1.mp4`–`4.mp4`), dynamic portfolio preview, Three.js r128 3D concierge with Web Speech API narration, FAQ chat widget, and private consultation form.
- `/projects` — Portfolio directory with category filtering and general enquiry form (`projects/index.html`, rendered by `js/projects.js`).
- `/projects/luxury-residences`, `/projects/skyline-tower`, `/projects/premium-villas` — Project detail pages rendered from centralized data (`js/data.js` seeds + `js/backend.js` live data). `?slug=<slug>` on `/projects` also works for local static hosting.
- `/admin` — Admin Dashboard (`admin/index.html`) for managing projects, gallery/videos, floor plans, amenities, specifications, enquiries (status workflow + CSV export), and site settings — including image/video uploads.

`vercel.json` rewrites clean routes (`/projects`, `/projects/:slug`, `/admin`) to their static HTML shells and serves everything else as static files. The site auto-detects its own root from the script URL, so it works on Vercel, a root static server (`python -m http.server`), and subpath hosting.

### How the backend layer works

`js/backend.js` is the single data boundary. When `supabaseUrl` and `supabaseAnonKey` are set in `js/config.js`, it uses Supabase REST/Auth/Storage directly (fetch, no SDK). When they are blank, it transparently runs in **Local Workspace Mode** using `localStorage` seeded from `js/data.js`, so the entire site and admin dashboard work with zero external services for previews and demos.

## Local Preview

```bash
python -m http.server 4173
# open http://127.0.0.1:4173/
```

Local Workspace Mode notes:

- First visit to `/admin`: choose any email and a passphrase (4+ characters). That passphrase is stored in this browser's `localStorage` and unlocks the dashboard on later visits. This is a convenience gate for local previews only — it is **not** real security; use Supabase Auth for live deployments.
- "Reset Local Demo Data" in Site Settings restores the seed projects/settings and clears local enquiries + the local passphrase.
- Local uploads: images under 2 MB are stored as data URLs; larger files and videos need Supabase Storage (or enter a URL/path manually).
- Enquiries submitted in local mode are saved to `localStorage` and appear in `/admin → Enquiries`.

## Connecting Supabase (Recommended for Production)

1. Create a Supabase project.
2. In **SQL Editor**, run [`supabase/schema.sql`](supabase/schema.sql). It creates all tables, RLS policies, explicit grants, timestamp triggers, and the public `project-media` Storage bucket with admin-only write policies. It is safe to re-run.
3. Optionally run [`supabase/seed.sql`](supabase/seed.sql) to insert the starter `site_settings` row and the 3 launch projects with their amenities, specifications, floor plans, and media.
4. Create your admin user under **Authentication → Users** (email + password). Then whitelist that user in SQL:

   ```sql
   insert into public.admin_users (user_id, email, role)
   select id, email, 'admin' from auth.users where email = 'you@example.com'
   on conflict (user_id) do nothing;
   ```

5. Add your **Project URL** and **public `anon` key** (never the `service_role` key!) to `js/config.js`:

```js
window.SITE_CONFIG = {
  // ...
  supabaseUrl: "https://YOUR_PROJECT.supabase.co",
  supabaseAnonKey: "YOUR_PUBLIC_ANON_KEY",
  supabaseBucket: "project-media"
};
```

### Security model

- **Never** put the `service_role` key in `js/config.js` or any client file. Only the public `anon` key belongs there.
- RLS is enabled on every table. The public can read published projects and their child rows, read site settings, and insert new enquiries (validated to `status = 'new'` with length/format checks). Everything else requires an authenticated user listed in `public.admin_users` (checked by the `public.is_admin()` `SECURITY DEFINER` function).
- Admin sign-in calls Supabase Auth, then verifies the user exists in `public.admin_users` before opening the dashboard. Access tokens are refreshed automatically using the refresh token; an expired token triggers a single refresh + retry. Non-admin accounts are rejected before any data loads.
- Storage bucket `project-media` is public-read; `INSERT`/`UPDATE`/`DELETE` on `storage.objects` are restricted to `public.is_admin()`.
- Admin users are added manually via SQL (no client-side insert policy on `admin_users`).

### Supabase-backed features

- Project CRUD, publish/unpublish, duplicate-slug protection, and ordered child collections (`project_media`, `project_amenities`, `project_specifications`, `project_floor_plans`).
- Media uploads from the admin editor: hero image/video, per-gallery image/video, and floor-plan images.
- Enquiries with status workflow (`new`, `contacted`, `scheduled`, `archived`) and CSV export.
- Site settings (brand name, tagline, contact details, WhatsApp, optional form endpoint, viewing gallery address).

## Admin Dashboard Guide

- **Overview** — KPI counts (total/published/draft projects, new enquiries) and recent enquiries.
- **Projects** — Edit, Publish/Unpublish, View live page, Delete, or create a new project. The editor covers core fields, hero media uploads, gallery items (image and/or video + caption), floor plans, amenities, and specifications. Blank repeating rows are dropped on save; duplicate slugs are rejected with a clear message.
- **Enquiries** — Change status inline, delete, and export all enquiries as a UTF-8 CSV.
- **Site Settings** — Brand/contact/WhatsApp/form-endpoint/address settings applied live on the homepage, project pages, and invitation card imprint. WhatsApp opens `wa.me/<digits>` once a number is saved; otherwise the button explains it is not configured.

## Testing & Known Limits

- Static/UI verification was performed with headless Chrome (Playwright) across 360–1920 px viewports for `/`, `/projects`, all three project detail pages, the not-found page, and `/admin`: no horizontal overflow, no clipped fixed controls, no console errors, and interactive flows (tour, floor selector, lens, invitation Canvas + download, gallery lightbox, chat, enquiry form, admin CRUD/settings/CSV) were exercised in Local Workspace Mode.
- **Live Supabase behavior (Auth, RLS policies, Storage uploads, REST sync) has not been executed against a provisioned Supabase project in this environment** because no project URL/key is configured. The SQL and client integration were reviewed by code inspection only — run a quick smoke test (sign in, create/publish a project, upload media, submit an enquiry) after connecting your project.
- Project gallery/specification media for the two concept projects intentionally reuse the verified flagship assets; all copy labels them as concepts/artist's impressions.

## Preserved Assets

`assets/three.min.js` is Three.js **r128** (not upgraded), and all original media (`film.mp4`, `1–4.mp4`, `1–4.jpg`, `s1–s4.mp4`, `v1–v5.jpg`) remain in place and are used by the homepage experience.
