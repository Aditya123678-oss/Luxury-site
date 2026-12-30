/* ==========================================================================
   Runtime Configuration
   Configure Supabase, Formspree/API endpoint, WhatsApp, and brand metadata.
   NEVER put a Supabase service_role key here — only the public anon key.
   ========================================================================== */

window.SITE_CONFIG = {
  brandName: "Aurelia Estates",
  brandTagline: "Elevated Architectural Living",
  contactEmail: "",
  contactPhone: "",
  officeAddress: "Private Viewing Gallery — Confirmed Upon Appointment",
  formEndpoint: "",
  whatsapp: "",
  // Optional Supabase backend (leave blank to run seamlessly in Local Storage mode)
  supabaseUrl: "",
  supabaseAnonKey: "",
  supabaseBucket: "project-media",
  // Origin / material notes spoken by the 3D concierge during the walkthrough
  conciergeOrigins: ["", "", "", "", "", "", "", ""]
};

// Keep backward-compatible global alias used by the original site
window.CONFIG = window.SITE_CONFIG;
