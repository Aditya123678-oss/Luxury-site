/* ==========================================================================
   Centralized Multi-Project Portfolio Data
   Flagship assets reuse verified local media in /assets/ — zero broken URLs.
   Editable and extendable through the Admin Dashboard (/admin).
   ========================================================================== */

window.DEFAULT_SETTINGS = {
  brandName: "Aurelia Estates",
  brandTagline: "Elevated Architectural Living",
  heroHeadline: "Experience a New Dimension of Luxury",
  heroSubheadline: "An icon of elevated living. Exclusive 5BHK sky residences and architectural sanctuaries curated for discerning homeowners.",
  contactEmail: "",
  contactPhone: "",
  whatsapp: "",
  formEndpoint: "",
  officeAddress: "Private Viewing Gallery — By Appointment Only"
};

window.SEED_PROJECTS = [
  {
    id: "proj-luxury-residences",
    slug: "luxury-residences",
    name: "5BHK Residences",
    subtitle: "Flagship 20-Storey Sky Tower",
    location: "Prime Skyline District",
    category: "Sky Residences",
    status: "published",
    featured: true,
    priceLabel: "Price on Private Request",
    configuration: "5 BHK · 20 Floors",
    heroImage: "/assets/1.jpg",
    heroVideo: "/assets/film.mp4",
    shortDescription: "An architectural statement rising 20 storeys above the skyline, pairing sweeping curved glass balconies with sculpted interiors.",
    description: "Conceived as a calm vertical sanctuary above the city lights, each residence transitions seamlessly from wrap-around planted balconies into curved living lounges, an illuminated marble island kitchen, serene corner bedrooms, and spa-caliber baths overlooking the horizon.",
    exterior: "Curved panoramic glass façade with recessed champagne-lit cantilevered balconies, planted terrace pockets, and an understated dusk-lit silhouette designed to capture 270-degree skyline vistas.",
    interior: "Warm ivory stone flooring, sculptural curved cove-lit ceilings, fluted timber walls, custom cream curved lounges, marble-finish waterfall islands, and floor-to-ceiling glazing in every principal suite.",
    amenities: [
      { title: "Skyline Balcony Terraces", detail: "Wrap-around planted balconies framed in curved low-iron glass." },
      { title: "Sculpted Living & Dining", detail: "Open-plan lounge with curved seating and statement pendant lighting." },
      { title: "Island Culinary Suite", detail: "Marble-finish island kitchen with illuminated timber shelving and integrated appliances." },
      { title: "Primary Sanctuary", detail: "Corner suite with upholstered bed, private study desk, and twilight skyline glazing." },
      { title: "Spa Bathroom", detail: "Freestanding soaking tub, frameless glass rain shower, and dual marble vanity." },
      { title: "Private Concierge", detail: "Dedicated viewing appointments and personalized floor selection advisory." }
    ],
    specifications: [
      { label: "Typology", value: "Exclusive 5BHK Residences" },
      { label: "Tower Height", value: "20 Residential Floors" },
      { label: "Façade", value: "Curved Floor-to-Ceiling Glazing" },
      { label: "Living Finish", value: "Warm Stone & Fluted Timber" },
      { label: "Kitchen", value: "Marble-Finish Island with Lit Shelving" },
      { label: "Availability", value: "Confirmed Upon Private Enquiry" }
    ],
    floorPlans: [
      { name: "Typical 5BHK Residence", area: "Dimensions confirmed on enquiry", bedrooms: "5 Bedrooms", notes: "Includes wrap-around balcony, living/dining lounge, island kitchen, primary suite, and spa bath.", image: "/assets/v2.jpg" },
      { name: "Skyline Corner Suite Wing", area: "Dimensions confirmed on enquiry", bedrooms: "Primary Suite + Study", notes: "Corner glazing with lounge chair, private study desk, and en-suite soaking tub.", image: "/assets/v4.jpg" }
    ],
    gallery: [
      { src: "/assets/1.jpg", video: "/assets/1.mp4", caption: "Balcony to Living Room", category: "exterior" },
      { src: "/assets/2.jpg", video: "/assets/2.mp4", caption: "Living Room to Kitchen", category: "interior" },
      { src: "/assets/3.jpg", video: "/assets/3.mp4", caption: "Kitchen to Bedroom", category: "interior" },
      { src: "/assets/4.jpg", video: "/assets/4.mp4", caption: "Bedroom to Bathroom", category: "interior" },
      { src: "/assets/v5.jpg", video: "", caption: "Spa Bathroom Suite", category: "interior" }
    ],
    updatedAt: "2026-12-30T10:00:00.000Z"
  },
  {
    id: "proj-skyline-tower",
    slug: "skyline-tower",
    name: "Skyline Tower",
    subtitle: "Elevated Penthouse Collection",
    location: "Metropolitan Waterfront",
    category: "Penthouses",
    status: "published",
    featured: true,
    priceLabel: "Price on Private Request",
    configuration: "4 & 5 BHK Duplex · Concept",
    heroImage: "/assets/v2.jpg",
    heroVideo: "",
    shortDescription: "Double-height twilight residences designed around panoramic glass walls, sculptural lounges, and effortless indoor-outdoor entertaining.",
    description: "A curated portfolio concept showcasing generous lateral living rooms framed by twilight skyline panoramas, bespoke dining salons, and serene acoustic privacy throughout. Full architectural dossier and floor schedules can be updated via the Admin Dashboard.",
    exterior: "Tiered glass-and-bronze tower massing with cantilevered twilight decks.",
    interior: "Bespoke cream upholstery, travertine-style tables, recessed cove illumination, and brushed bronze accents.",
    amenities: [
      { title: "Grand Reception Salon", detail: "Double-height arrival space with curated concierge hospitality." },
      { title: "Private Dining Terrace", detail: "Open-air skyline entertaining suite overlooking the horizon." },
      { title: "Acoustic Glazing", detail: "Triple-layered floor-to-ceiling perimeter glass for quiet comfort." },
      { title: "Chef's Show Kitchen", detail: "Integrated culinary island tailored for private hosting." }
    ],
    specifications: [
      { label: "Typology", value: "4 & 5 BHK Sky Residences" },
      { label: "Stage", value: "Private Preview / Concept" },
      { label: "Interiors", value: "Warm Ivory, Stone & Champagne Gold" },
      { label: "Views", value: "Uninterrupted Skyline Panorama" }
    ],
    floorPlans: [
      { name: "Panoramic Living Layout", area: "To be released", bedrooms: "4 / 5 BHK", notes: "Replace with approved CAD or architectural plan via Admin Dashboard.", image: "/assets/v2.jpg" }
    ],
    gallery: [
      { src: "/assets/v2.jpg", video: "/assets/2.mp4", caption: "Panoramic Living Salon", category: "interior" },
      { src: "/assets/v3.jpg", video: "/assets/3.mp4", caption: "Culinary Island Suite", category: "interior" },
      { src: "/assets/v1.jpg", video: "/assets/1.mp4", caption: "Twilight Sky Deck", category: "exterior" }
    ],
    updatedAt: "2026-12-28T10:00:00.000Z"
  },
  {
    id: "proj-premium-villas",
    slug: "premium-villas",
    name: "Premium Villas",
    subtitle: "Private Sanctuary Residences",
    location: "Serene Crest Enclave",
    category: "Private Villas",
    status: "published",
    featured: true,
    priceLabel: "Price on Private Request",
    configuration: "5 BHK Private Suites · Concept",
    heroImage: "/assets/v5.jpg",
    heroVideo: "",
    shortDescription: "Intimate private-suite architecture celebrating natural stone, spa-inspired bathrooms, quiet study retreats, and soft architectural lighting.",
    description: "An ultra-low-density collection crafted for serene daily living. Every space balances quiet luxury materials — marble-veined surfaces, warm oak cabinetry, linen textures, and soft indirect cove illumination. Details, media, and availability are fully manageable from the Admin Dashboard.",
    exterior: "Private terrace decks with warm architectural uplighting and lush perimeter greenery.",
    interior: "Sculptural freestanding baths, rain showers, calm master retreats, and custom millwork storage.",
    amenities: [
      { title: "Wellness Spa Suites", detail: "Hotel-grade freestanding tubs, rain showers, and dual marble vanities." },
      { title: "Dedicated Home Study", detail: "Quiet timber-lined writing suite framed by floor-to-ceiling windows." },
      { title: "Bespoke Culinary Lounge", detail: "Warm walnut cabinetry paired with backlit display shelving." },
      { title: "Private Garden Terrace", detail: "Secluded outdoor lounge planted for year-round privacy." }
    ],
    specifications: [
      { label: "Typology", value: "Private Luxury Villas / Suites" },
      { label: "Stage", value: "Private Preview / Concept" },
      { label: "Bathrooms", value: "Natural Stone & Freestanding Tub" },
      { label: "Lighting", value: "Warm Indirect Architectural Cove" }
    ],
    floorPlans: [
      { name: "Sanctuary Suite Plan", area: "To be released", bedrooms: "5 Suites", notes: "Upload official floor plans via Admin Dashboard.", image: "/assets/v4.jpg" }
    ],
    gallery: [
      { src: "/assets/v5.jpg", video: "/assets/4.mp4", caption: "Private Spa Bathroom", category: "interior" },
      { src: "/assets/v4.jpg", video: "/assets/4.mp4", caption: "Master Sanctuary Suite", category: "interior" },
      { src: "/assets/v3.jpg", video: "/assets/3.mp4", caption: "Warm Walnut Kitchen", category: "interior" }
    ],
    updatedAt: "2026-12-26T10:00:00.000Z"
  }
];
