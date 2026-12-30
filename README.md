# Aurelia Estates — Multi-Project Luxury Real Estate Website

Static HTML5, CSS3, Vanilla JavaScript, and Three.js r128 luxury real estate platform ready for GitHub and Vercel.

## Architecture

- `/` — Flagship homepage (`index.html`) featuring full-screen hero video (`assets/film.mp4`), interactive 4-scene scroll-scrubbed walkthrough (`assets/s1.mp4`–`s4.mp4`), 20-floor selector, 2.2× room magnifier lens (`assets/v1.jpg`–`v5.jpg`), personalized Canvas API invitation card with JPEG download, HD video lightbox gallery (`assets/1.mp4`–`4.mp4`), dynamic portfolio preview, preserved Three.js r128 3D concierge with Web Speech API narration, FAQ chat widget, and private consultation form.
- `/projects` — Portfolio directory with category filtering (`projects/index.html`).
- `/projects/luxury-residences`, `/projects/skyline-tower`, `/projects/premium-villas` — Dynamic project detail pages rendered from centralized data (`js/data.js` / backend).
- `/admin` — Full Admin Dashboard (`admin/index.html`) for managing projects, media, floor plans, amenities, specifications, enquiries (with CSV export), and site settings.

## Connecting Supabase (Optional Live Backend)

Out of the box, the site and Admin Dashboard operate cleanly in **Local Workspace Mode** (`localStorage`) so every feature works immediately with zero external dependencies.

To enable live multi-device persistence, uploads, and secure auth:

1. Create a Supabase project.
2. Run [`supabase/schema.sql`](supabase/schema.sql) in the Supabase SQL Editor.
3. Create a public Storage bucket named `project-media` (restrict write policies to `public.is_admin()`).
4. Create your admin user under **Authentication → Users** and insert their `user_id` + `email` into `public.admin_users`.
5. Add your **Project URL** and **public `anon` key** (never the `service_role` key!) to `js/config.js`:

```js
window.SITE_CONFIG = {
  // ...
  supabaseUrl: "https://YOUR_PROJECT.supabase.co",
  supabaseAnonKey: "YOUR_PUBLIC_ANON_KEY",
  supabaseBucket: "project-media"
};
```
