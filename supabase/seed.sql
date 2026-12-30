-- ============================================================================
-- Aurelia Estates — Starter Content Seed (generated from js/data.js)
-- Run AFTER supabase/schema.sql. Safe to re-run: existing slugs/rows are kept.
-- ============================================================================

insert into public.site_settings (brand_name, brand_tagline, contact_email, contact_phone, whatsapp, form_endpoint, office_address)
select 'Aurelia Estates', 'Elevated Architectural Living', '', '', '', '', 'Private Viewing Gallery — By Appointment Only'
where not exists (select 1 from public.site_settings);

-- ---------------------------------------------------------------------------
-- Project: luxury-residences
-- ---------------------------------------------------------------------------
insert into public.projects (slug, name, subtitle, location, category, status, featured, price_label, configuration, hero_image, hero_video, short_description, description, exterior, interior)
values (
  'luxury-residences', '5BHK Residences', 'Flagship 20-Storey Sky Tower', 'Prime Skyline District', 'Sky Residences', 'published', true,
  'Price on Private Request', '5 BHK · 20 Floors', '/assets/1.jpg', '/assets/film.mp4', 'An architectural statement rising 20 storeys above the skyline, pairing sweeping curved glass balconies with sculpted interiors.', 'Conceived as a calm vertical sanctuary above the city lights, each residence transitions seamlessly from wrap-around planted balconies into curved living lounges, an illuminated marble island kitchen, serene corner bedrooms, and spa-caliber baths overlooking the horizon.', 'Curved panoramic glass façade with recessed champagne-lit cantilevered balconies, planted terrace pockets, and an understated dusk-lit silhouette designed to capture 270-degree skyline vistas.', 'Warm ivory stone flooring, sculptural curved cove-lit ceilings, fluted timber walls, custom cream curved lounges, marble-finish waterfall islands, and floor-to-ceiling glazing in every principal suite.'
)
on conflict (slug) do nothing;

insert into public.project_amenities (project_id, title, detail, sort_order)
select p.id, v.title, v.detail, v.sort_order
from public.projects p
cross join (values
  ('Skyline Balcony Terraces', 'Wrap-around planted balconies framed in curved low-iron glass.', 0),
  ('Sculpted Living & Dining', 'Open-plan lounge with curved seating and statement pendant lighting.', 1),
  ('Island Culinary Suite', 'Marble-finish island kitchen with illuminated timber shelving and integrated appliances.', 2),
  ('Primary Sanctuary', 'Corner suite with upholstered bed, private study desk, and twilight skyline glazing.', 3),
  ('Spa Bathroom', 'Freestanding soaking tub, frameless glass rain shower, and dual marble vanity.', 4),
  ('Private Concierge', 'Dedicated viewing appointments and personalized floor selection advisory.', 5)
) as v(title, detail, sort_order)
where p.slug = 'luxury-residences'
  and not exists (select 1 from public.project_amenities x where x.project_id = p.id);

insert into public.project_specifications (project_id, label, value, sort_order)
select p.id, v.label, v.value, v.sort_order
from public.projects p
cross join (values
  ('Typology', 'Exclusive 5BHK Residences', 0),
  ('Tower Height', '20 Residential Floors', 1),
  ('Façade', 'Curved Floor-to-Ceiling Glazing', 2),
  ('Living Finish', 'Warm Stone & Fluted Timber', 3),
  ('Kitchen', 'Marble-Finish Island with Lit Shelving', 4),
  ('Availability', 'Confirmed Upon Private Enquiry', 5)
) as v(label, value, sort_order)
where p.slug = 'luxury-residences'
  and not exists (select 1 from public.project_specifications x where x.project_id = p.id);

insert into public.project_floor_plans (project_id, name, area, bedrooms, notes, image_url, sort_order)
select p.id, v.name, v.area, v.bedrooms, v.notes, v.image_url, v.sort_order
from public.projects p
cross join (values
  ('Typical 5BHK Residence', 'Dimensions confirmed on enquiry', '5 Bedrooms', 'Includes wrap-around balcony, living/dining lounge, island kitchen, primary suite, and spa bath.', '/assets/v2.jpg', 0),
  ('Skyline Corner Suite Wing', 'Dimensions confirmed on enquiry', 'Primary Suite + Study', 'Corner glazing with lounge chair, private study desk, and en-suite soaking tub.', '/assets/v4.jpg', 1)
) as v(name, area, bedrooms, notes, image_url, sort_order)
where p.slug = 'luxury-residences'
  and not exists (select 1 from public.project_floor_plans x where x.project_id = p.id);

insert into public.project_media (project_id, url, video_url, caption, category, sort_order)
select p.id, v.url, v.video_url, v.caption, v.category, v.sort_order
from public.projects p
cross join (values
  ('/assets/1.jpg', '/assets/1.mp4', 'Balcony to Living Room', 'exterior', 0),
  ('/assets/2.jpg', '/assets/2.mp4', 'Living Room to Kitchen', 'interior', 1),
  ('/assets/3.jpg', '/assets/3.mp4', 'Kitchen to Bedroom', 'interior', 2),
  ('/assets/4.jpg', '/assets/4.mp4', 'Bedroom to Bathroom', 'interior', 3),
  ('/assets/v5.jpg', '', 'Spa Bathroom Suite', 'interior', 4)
) as v(url, video_url, caption, category, sort_order)
where p.slug = 'luxury-residences'
  and not exists (select 1 from public.project_media x where x.project_id = p.id);

-- ---------------------------------------------------------------------------
-- Project: skyline-tower
-- ---------------------------------------------------------------------------
insert into public.projects (slug, name, subtitle, location, category, status, featured, price_label, configuration, hero_image, hero_video, short_description, description, exterior, interior)
values (
  'skyline-tower', 'Skyline Tower', 'Elevated Penthouse Collection', 'Metropolitan Waterfront', 'Penthouses', 'published', true,
  'Price on Private Request', '4 & 5 BHK Duplex · Concept', '/assets/v2.jpg', '', 'Double-height twilight residences designed around panoramic glass walls, sculptural lounges, and effortless indoor-outdoor entertaining.', 'A curated portfolio concept showcasing generous lateral living rooms framed by twilight skyline panoramas, bespoke dining salons, and serene acoustic privacy throughout. Full architectural dossier and floor schedules can be updated via the Admin Dashboard.', 'Tiered glass-and-bronze tower massing with cantilevered twilight decks.', 'Bespoke cream upholstery, travertine-style tables, recessed cove illumination, and brushed bronze accents.'
)
on conflict (slug) do nothing;

insert into public.project_amenities (project_id, title, detail, sort_order)
select p.id, v.title, v.detail, v.sort_order
from public.projects p
cross join (values
  ('Grand Reception Salon', 'Double-height arrival space with curated concierge hospitality.', 0),
  ('Private Dining Terrace', 'Open-air skyline entertaining suite overlooking the horizon.', 1),
  ('Acoustic Glazing', 'Triple-layered floor-to-ceiling perimeter glass for quiet comfort.', 2),
  ('Chef''s Show Kitchen', 'Integrated culinary island tailored for private hosting.', 3)
) as v(title, detail, sort_order)
where p.slug = 'skyline-tower'
  and not exists (select 1 from public.project_amenities x where x.project_id = p.id);

insert into public.project_specifications (project_id, label, value, sort_order)
select p.id, v.label, v.value, v.sort_order
from public.projects p
cross join (values
  ('Typology', '4 & 5 BHK Sky Residences', 0),
  ('Stage', 'Private Preview / Concept', 1),
  ('Interiors', 'Warm Ivory, Stone & Champagne Gold', 2),
  ('Views', 'Uninterrupted Skyline Panorama', 3)
) as v(label, value, sort_order)
where p.slug = 'skyline-tower'
  and not exists (select 1 from public.project_specifications x where x.project_id = p.id);

insert into public.project_floor_plans (project_id, name, area, bedrooms, notes, image_url, sort_order)
select p.id, v.name, v.area, v.bedrooms, v.notes, v.image_url, v.sort_order
from public.projects p
cross join (values
  ('Panoramic Living Layout', 'To be released', '4 / 5 BHK', 'Replace with approved CAD or architectural plan via Admin Dashboard.', '/assets/v2.jpg', 0)
) as v(name, area, bedrooms, notes, image_url, sort_order)
where p.slug = 'skyline-tower'
  and not exists (select 1 from public.project_floor_plans x where x.project_id = p.id);

insert into public.project_media (project_id, url, video_url, caption, category, sort_order)
select p.id, v.url, v.video_url, v.caption, v.category, v.sort_order
from public.projects p
cross join (values
  ('/assets/v2.jpg', '/assets/2.mp4', 'Panoramic Living Salon', 'interior', 0),
  ('/assets/v3.jpg', '/assets/3.mp4', 'Culinary Island Suite', 'interior', 1),
  ('/assets/v1.jpg', '/assets/1.mp4', 'Twilight Sky Deck', 'exterior', 2)
) as v(url, video_url, caption, category, sort_order)
where p.slug = 'skyline-tower'
  and not exists (select 1 from public.project_media x where x.project_id = p.id);

-- ---------------------------------------------------------------------------
-- Project: premium-villas
-- ---------------------------------------------------------------------------
insert into public.projects (slug, name, subtitle, location, category, status, featured, price_label, configuration, hero_image, hero_video, short_description, description, exterior, interior)
values (
  'premium-villas', 'Premium Villas', 'Private Sanctuary Residences', 'Serene Crest Enclave', 'Private Villas', 'published', true,
  'Price on Private Request', '5 BHK Private Suites · Concept', '/assets/v5.jpg', '', 'Intimate private-suite architecture celebrating natural stone, spa-inspired bathrooms, quiet study retreats, and soft architectural lighting.', 'An ultra-low-density collection crafted for serene daily living. Every space balances quiet luxury materials — marble-veined surfaces, warm oak cabinetry, linen textures, and soft indirect cove illumination. Details, media, and availability are fully manageable from the Admin Dashboard.', 'Private terrace decks with warm architectural uplighting and lush perimeter greenery.', 'Sculptural freestanding baths, rain showers, calm master retreats, and custom millwork storage.'
)
on conflict (slug) do nothing;

insert into public.project_amenities (project_id, title, detail, sort_order)
select p.id, v.title, v.detail, v.sort_order
from public.projects p
cross join (values
  ('Wellness Spa Suites', 'Hotel-grade freestanding tubs, rain showers, and dual marble vanities.', 0),
  ('Dedicated Home Study', 'Quiet timber-lined writing suite framed by floor-to-ceiling windows.', 1),
  ('Bespoke Culinary Lounge', 'Warm walnut cabinetry paired with backlit display shelving.', 2),
  ('Private Garden Terrace', 'Secluded outdoor lounge planted for year-round privacy.', 3)
) as v(title, detail, sort_order)
where p.slug = 'premium-villas'
  and not exists (select 1 from public.project_amenities x where x.project_id = p.id);

insert into public.project_specifications (project_id, label, value, sort_order)
select p.id, v.label, v.value, v.sort_order
from public.projects p
cross join (values
  ('Typology', 'Private Luxury Villas / Suites', 0),
  ('Stage', 'Private Preview / Concept', 1),
  ('Bathrooms', 'Natural Stone & Freestanding Tub', 2),
  ('Lighting', 'Warm Indirect Architectural Cove', 3)
) as v(label, value, sort_order)
where p.slug = 'premium-villas'
  and not exists (select 1 from public.project_specifications x where x.project_id = p.id);

insert into public.project_floor_plans (project_id, name, area, bedrooms, notes, image_url, sort_order)
select p.id, v.name, v.area, v.bedrooms, v.notes, v.image_url, v.sort_order
from public.projects p
cross join (values
  ('Sanctuary Suite Plan', 'To be released', '5 Suites', 'Upload official floor plans via Admin Dashboard.', '/assets/v4.jpg', 0)
) as v(name, area, bedrooms, notes, image_url, sort_order)
where p.slug = 'premium-villas'
  and not exists (select 1 from public.project_floor_plans x where x.project_id = p.id);

insert into public.project_media (project_id, url, video_url, caption, category, sort_order)
select p.id, v.url, v.video_url, v.caption, v.category, v.sort_order
from public.projects p
cross join (values
  ('/assets/v5.jpg', '/assets/4.mp4', 'Private Spa Bathroom', 'interior', 0),
  ('/assets/v4.jpg', '/assets/4.mp4', 'Master Sanctuary Suite', 'interior', 1),
  ('/assets/v3.jpg', '/assets/3.mp4', 'Warm Walnut Kitchen', 'interior', 2)
) as v(url, video_url, caption, category, sort_order)
where p.slug = 'premium-villas'
  and not exists (select 1 from public.project_media x where x.project_id = p.id);
