/* ==========================================================================
   Backend Service Layer
   Supports Supabase REST/Auth/Storage (zero SDK bloat, Anon Key + RLS)
   with automatic transparent LocalStorage fallback when unconfigured.
   ========================================================================== */

(function () {
  const KEYS = {
    projects: "aurelia_projects_v1",
    inquiries: "aurelia_inquiries_v1",
    settings: "aurelia_settings_v1",
    session: "aurelia_admin_session_v1",
    adminPin: "aurelia_local_admin_pass_v1"
  };

  const cfg = () => window.SITE_CONFIG || {};
  const isSupabaseConfigured = () =>
    Boolean(cfg().supabaseUrl && cfg().supabaseAnonKey);

  const safeParse = (raw, fallback) => {
    try {
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  };

  const readLS = (key, fallback) => {
    try {
      return safeParse(localStorage.getItem(key), fallback);
    } catch {
      return fallback;
    }
  };

  const writeLS = (key, val) => {
    try {
      localStorage.setItem(key, JSON.stringify(val));
      return true;
    } catch {
      return false;
    }
  };

  function getSession() {
    return readLS(KEYS.session, null);
  }

  function setSession(session) {
    if (!session) {
      try { localStorage.removeItem(KEYS.session); } catch {}
      return;
    }
    writeLS(KEYS.session, session);
  }

  function headers(extra = {}) {
    const c = cfg();
    const s = getSession();
    const token = s && s.access_token ? s.access_token : c.supabaseAnonKey;
    return {
      apikey: c.supabaseAnonKey,
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      ...extra
    };
  }

  async function sbFetch(path, options = {}) {
    const base = cfg().supabaseUrl.replace(/\/+$/, "");
    const res = await fetch(`${base}${path}`, {
      ...options,
      headers: headers(options.headers || {})
    });
    if (!res.ok) {
      const text = await res.text().catch(() => "");
      throw new Error(text || `Request failed (${res.status})`);
    }
    const ct = res.headers.get("content-type") || "";
    return ct.includes("application/json") ? res.json() : res.text();
  }

  function seedIfNeeded() {
    if (!readLS(KEYS.projects, null)) {
      writeLS(KEYS.projects, window.SEED_PROJECTS || []);
    }
    if (!readLS(KEYS.settings, null)) {
      writeLS(KEYS.settings, { ...(window.DEFAULT_SETTINGS || {}), ...(cfg() || {}) });
    }
    if (!readLS(KEYS.inquiries, null)) {
      writeLS(KEYS.inquiries, []);
    }
  }

  // ---- Mode Info ----
  function getMode() {
    return isSupabaseConfigured() ? "supabase" : "local";
  }

  // ---- Projects ----
  async function getProjects({ includeDrafts = false } = {}) {
    if (isSupabaseConfigured()) {
      const filter = includeDrafts ? "" : "&status=eq.published";
      const rows = await sbFetch(
        `/rest/v1/projects?select=*,project_media(*),project_amenities(*),project_specifications(*),project_floor_plans(*)&order=updated_at.desc${filter}`
      );
      return rows.map(fromSupabaseProject);
    }
    seedIfNeeded();
    const list = readLS(KEYS.projects, window.SEED_PROJECTS || []);
    return includeDrafts ? list : list.filter((p) => p.status === "published");
  }

  async function getProjectBySlug(slug, { includeDrafts = false } = {}) {
    const all = await getProjects({ includeDrafts });
    return all.find((p) => p.slug === slug) || null;
  }

  function toSupabaseProject(p) {
    return {
      slug: p.slug,
      name: p.name,
      subtitle: p.subtitle || "",
      location: p.location || "",
      category: p.category || "Sky Residences",
      status: p.status || "draft",
      featured: Boolean(p.featured),
      price_label: p.priceLabel || "Price on Private Request",
      configuration: p.configuration || "",
      hero_image: p.heroImage || "",
      hero_video: p.heroVideo || "",
      short_description: p.shortDescription || "",
      description: p.description || "",
      exterior: p.exterior || "",
      interior: p.interior || "",
      updated_at: new Date().toISOString()
    };
  }

  function fromSupabaseProject(row) {
    return {
      id: row.id,
      slug: row.slug,
      name: row.name,
      subtitle: row.subtitle || "",
      location: row.location || "",
      category: row.category || "Sky Residences",
      status: row.status || "draft",
      featured: Boolean(row.featured),
      priceLabel: row.price_label || "Price on Private Request",
      configuration: row.configuration || "",
      heroImage: row.hero_image || "/assets/1.jpg",
      heroVideo: row.hero_video || "",
      shortDescription: row.short_description || "",
      description: row.description || "",
      exterior: row.exterior || "",
      interior: row.interior || "",
      amenities: (row.project_amenities || []).map((a) => ({ title: a.title, detail: a.detail || "" })),
      specifications: (row.project_specifications || []).map((s) => ({ label: s.label, value: s.value })),
      floorPlans: (row.project_floor_plans || []).map((f) => ({
        name: f.name, area: f.area || "", bedrooms: f.bedrooms || "", notes: f.notes || "", image: f.image_url || ""
      })),
      gallery: (row.project_media || []).map((m) => ({
        src: m.url, video: m.video_url || "", caption: m.caption || "", category: m.category || "interior"
      })),
      updatedAt: row.updated_at || new Date().toISOString()
    };
  }

  async function saveProject(project) {
    const clean = {
      ...project,
      id: project.id || "proj-" + Date.now(),
      slug: UI.slugify(project.slug || project.name),
      updatedAt: new Date().toISOString(),
      amenities: Array.isArray(project.amenities) ? project.amenities : [],
      specifications: Array.isArray(project.specifications) ? project.specifications : [],
      floorPlans: Array.isArray(project.floorPlans) ? project.floorPlans : [],
      gallery: Array.isArray(project.gallery) ? project.gallery : []
    };

    if (isSupabaseConfigured()) {
      const payload = toSupabaseProject(clean);
      const isUuid = /^[0-9a-f-]{36}$/i.test(clean.id);
      let saved;
      if (isUuid) {
        const rows = await sbFetch(`/rest/v1/projects?id=eq.${clean.id}`, {
          method: "PATCH",
          headers: { Prefer: "return=representation" },
          body: JSON.stringify(payload)
        });
        saved = rows[0];
      } else {
        const rows = await sbFetch(`/rest/v1/projects`, {
          method: "POST",
          headers: { Prefer: "return=representation" },
          body: JSON.stringify(payload)
        });
        saved = rows[0];
      }
      // Sync child collections
      const pid = saved.id;
      await Promise.all([
        sbFetch(`/rest/v1/project_amenities?project_id=eq.${pid}`, { method: "DELETE" }),
        sbFetch(`/rest/v1/project_specifications?project_id=eq.${pid}`, { method: "DELETE" }),
        sbFetch(`/rest/v1/project_floor_plans?project_id=eq.${pid}`, { method: "DELETE" }),
        sbFetch(`/rest/v1/project_media?project_id=eq.${pid}`, { method: "DELETE" })
      ]);
      if (clean.amenities.length) {
        await sbFetch(`/rest/v1/project_amenities`, {
          method: "POST",
          body: JSON.stringify(clean.amenities.map((a, i) => ({ project_id: pid, title: a.title, detail: a.detail || "", sort_order: i })))
        });
      }
      if (clean.specifications.length) {
        await sbFetch(`/rest/v1/project_specifications`, {
          method: "POST",
          body: JSON.stringify(clean.specifications.map((s, i) => ({ project_id: pid, label: s.label, value: s.value, sort_order: i })))
        });
      }
      if (clean.floorPlans.length) {
        await sbFetch(`/rest/v1/project_floor_plans`, {
          method: "POST",
          body: JSON.stringify(clean.floorPlans.map((f, i) => ({ project_id: pid, name: f.name, area: f.area || "", bedrooms: f.bedrooms || "", notes: f.notes || "", image_url: f.image || "", sort_order: i })))
        });
      }
      if (clean.gallery.length) {
        await sbFetch(`/rest/v1/project_media`, {
          method: "POST",
          body: JSON.stringify(clean.gallery.map((m, i) => ({ project_id: pid, url: m.src, video_url: m.video || "", caption: m.caption || "", category: m.category || "interior", sort_order: i })))
        });
      }
      return fromSupabaseProject({ ...saved, project_amenities: clean.amenities, project_specifications: clean.specifications, project_floor_plans: clean.floorPlans, project_media: clean.gallery });
    }

    seedIfNeeded();
    const list = readLS(KEYS.projects, []);
    const idx = list.findIndex((p) => p.id === clean.id || p.slug === clean.slug);
    if (idx >= 0) list[idx] = clean;
    else list.unshift(clean);
    writeLS(KEYS.projects, list);
    return clean;
  }

  async function deleteProject(id) {
    if (isSupabaseConfigured()) {
      await sbFetch(`/rest/v1/projects?id=eq.${encodeURIComponent(id)}`, { method: "DELETE" });
      return true;
    }
    seedIfNeeded();
    const list = readLS(KEYS.projects, []).filter((p) => p.id !== id);
    writeLS(KEYS.projects, list);
    return true;
  }

  async function toggleProjectStatus(id) {
    if (isSupabaseConfigured()) {
      const rows = await sbFetch(`/rest/v1/projects?id=eq.${encodeURIComponent(id)}&select=id,status`);
      if (!rows.length) throw new Error("Project not found");
      const next = rows[0].status === "published" ? "draft" : "published";
      await sbFetch(`/rest/v1/projects?id=eq.${encodeURIComponent(id)}`, {
        method: "PATCH",
        body: JSON.stringify({ status: next, updated_at: new Date().toISOString() })
      });
      return next;
    }
    seedIfNeeded();
    const list = readLS(KEYS.projects, []);
    const item = list.find((p) => p.id === id);
    if (!item) throw new Error("Project not found");
    item.status = item.status === "published" ? "draft" : "published";
    item.updatedAt = new Date().toISOString();
    writeLS(KEYS.projects, list);
    return item.status;
  }

  // ---- Inquiries ----
  async function submitInquiry(data) {
    const entry = {
      id: "inq-" + Date.now(),
      name: String(data.name || "").trim(),
      email: String(data.email || "").trim(),
      phone: String(data.phone || "").trim(),
      visitDate: data.visit || data.visitDate || "",
      projectSlug: data.projectSlug || "luxury-residences",
      projectName: data.projectName || "5BHK Residences",
      floor: data.floor || "",
      message: String(data.message || "").trim(),
      status: "new",
      createdAt: new Date().toISOString()
    };

    // 1. If Supabase configured, persist directly to inquiries table
    if (isSupabaseConfigured()) {
      await sbFetch(`/rest/v1/inquiries`, {
        method: "POST",
        body: JSON.stringify({
          name: entry.name,
          email: entry.email,
          phone: entry.phone,
          visit_date: entry.visitDate || null,
          project_slug: entry.projectSlug,
          project_name: entry.projectName,
          floor_number: entry.floor || null,
          message: entry.message,
          status: "new"
        })
      });
      return { savedRemote: true, entry };
    }

    // 2. If a custom formEndpoint (e.g., Formspree) is configured, POST there too
    const settings = await getSettings();
    const endpoint = settings.formEndpoint || cfg().formEndpoint;
    if (endpoint) {
      const fd = new FormData();
      Object.entries(entry).forEach(([k, v]) => fd.append(k, v));
      const res = await fetch(endpoint, { method: "POST", body: fd, headers: { Accept: "application/json" } });
      if (!res.ok) throw new Error("Form endpoint rejected submission");
      return { savedRemote: true, entry };
    }

    // 3. Otherwise store locally so Admin Dashboard captures & displays real inquiries
    seedIfNeeded();
    const list = readLS(KEYS.inquiries, []);
    list.unshift(entry);
    writeLS(KEYS.inquiries, list);
    return { savedRemote: false, savedLocal: true, entry };
  }

  async function getInquiries() {
    if (isSupabaseConfigured()) {
      const rows = await sbFetch(`/rest/v1/inquiries?select=*&order=created_at.desc`);
      return rows.map((r) => ({
        id: r.id,
        name: r.name,
        email: r.email,
        phone: r.phone,
        visitDate: r.visit_date || "",
        projectSlug: r.project_slug || "",
        projectName: r.project_name || "",
        floor: r.floor_number || "",
        message: r.message || "",
        status: r.status || "new",
        createdAt: r.created_at
      }));
    }
    seedIfNeeded();
    return readLS(KEYS.inquiries, []);
  }

  async function updateInquiryStatus(id, status) {
    if (isSupabaseConfigured()) {
      await sbFetch(`/rest/v1/inquiries?id=eq.${encodeURIComponent(id)}`, {
        method: "PATCH",
        body: JSON.stringify({ status })
      });
      return true;
    }
    seedIfNeeded();
    const list = readLS(KEYS.inquiries, []);
    const item = list.find((i) => i.id === id);
    if (item) {
      item.status = status;
      writeLS(KEYS.inquiries, list);
    }
    return true;
  }

  async function deleteInquiry(id) {
    if (isSupabaseConfigured()) {
      await sbFetch(`/rest/v1/inquiries?id=eq.${encodeURIComponent(id)}`, { method: "DELETE" });
      return true;
    }
    seedIfNeeded();
    writeLS(KEYS.inquiries, readLS(KEYS.inquiries, []).filter((i) => i.id !== id));
    return true;
  }

  // ---- Media Upload ----
  async function uploadMedia(file, folder = "gallery") {
    if (!file) throw new Error("No file selected");
    if (isSupabaseConfigured()) {
      const base = cfg().supabaseUrl.replace(/\/+$/, "");
      const bucket = cfg().supabaseBucket || "project-media";
      const safeName = `${folder}/${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
      const s = getSession();
      const token = s && s.access_token ? s.access_token : cfg().supabaseAnonKey;
      const res = await fetch(`${base}/storage/v1/object/${bucket}/${safeName}`, {
        method: "POST",
        headers: {
          apikey: cfg().supabaseAnonKey,
          Authorization: `Bearer ${token}`,
          "Content-Type": file.type || "application/octet-stream"
        },
        body: file
      });
      if (!res.ok) throw new Error("Upload failed (" + res.status + ")");
      return `${base}/storage/v1/object/public/${bucket}/${safeName}`;
    }

    // Local preview fallback (images under 2MB persisted as data URLs; larger/video uses object URL for current session)
    if (file.type.startsWith("image/") && file.size < 2 * 1024 * 1024) {
      return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error("Could not read image"));
        reader.readAsDataURL(file);
      });
    }
    throw new Error("Large images and videos require Supabase Storage to be connected. You can still enter a relative path (e.g. /assets/1.mp4) or a public URL.");
  }

  // ---- Site Settings ----
  async function getSettings() {
    if (isSupabaseConfigured()) {
      const rows = await sbFetch(`/rest/v1/site_settings?select=*&limit=1`);
      if (rows.length) {
        return {
          ...window.DEFAULT_SETTINGS,
          brandName: rows[0].brand_name || window.DEFAULT_SETTINGS.brandName,
          brandTagline: rows[0].brand_tagline || window.DEFAULT_SETTINGS.brandTagline,
          contactEmail: rows[0].contact_email || "",
          contactPhone: rows[0].contact_phone || "",
          whatsapp: rows[0].whatsapp || "",
          formEndpoint: rows[0].form_endpoint || "",
          officeAddress: rows[0].office_address || ""
        };
      }
    }
    seedIfNeeded();
    return { ...window.DEFAULT_SETTINGS, ...readLS(KEYS.settings, {}) };
  }

  async function saveSettings(next) {
    if (isSupabaseConfigured()) {
      const existing = await sbFetch(`/rest/v1/site_settings?select=id&limit=1`);
      const body = {
        brand_name: next.brandName,
        brand_tagline: next.brandTagline,
        contact_email: next.contactEmail,
        contact_phone: next.contactPhone,
        whatsapp: next.whatsapp,
        form_endpoint: next.formEndpoint,
        office_address: next.officeAddress,
        updated_at: new Date().toISOString()
      };
      if (existing.length) {
        await sbFetch(`/rest/v1/site_settings?id=eq.${existing[0].id}`, {
          method: "PATCH",
          body: JSON.stringify(body)
        });
      } else {
        await sbFetch(`/rest/v1/site_settings`, { method: "POST", body: JSON.stringify(body) });
      }
      return next;
    }
    writeLS(KEYS.settings, next);
    return next;
  }

  // ---- Admin Auth ----
  async function signIn(email, password) {
    if (isSupabaseConfigured()) {
      const base = cfg().supabaseUrl.replace(/\/+$/, "");
      const res = await fetch(`${base}/auth/v1/token?grant_type=password`, {
        method: "POST",
        headers: { apikey: cfg().supabaseAnonKey, "Content-Type": "application/json" },
        body: JSON.stringify({ email, password })
      });
      if (!res.ok) throw new Error("Invalid email or password.");
      const data = await res.json();
      setSession({
        access_token: data.access_token,
        user: { email: data.user?.email || email },
        mode: "supabase"
      });
      return getSession();
    }

    // Local preview workspace authentication (stores user-chosen passphrase locally)
    const savedPass = localStorage.getItem(KEYS.adminPin);
    if (!email || !password || password.length < 4) {
      throw new Error("Enter an email and passphrase (at least 4 characters).");
    }
    if (savedPass && savedPass !== password) {
      throw new Error("Incorrect local workspace passphrase.");
    }
    if (!savedPass) {
      localStorage.setItem(KEYS.adminPin, password);
    }
    const session = { user: { email }, mode: "local", loginAt: new Date().toISOString() };
    setSession(session);
    return session;
  }

  function signOut() {
    setSession(null);
  }

  function hasLocalPassphrase() {
    try { return Boolean(localStorage.getItem(KEYS.adminPin)); } catch { return false; }
  }

  function resetLocalWorkspace() {
    Object.values(KEYS).forEach((k) => {
      try { localStorage.removeItem(k); } catch {}
    });
    seedIfNeeded();
  }

  seedIfNeeded();

  window.Backend = {
    getMode,
    isSupabaseConfigured,
    getSession,
    signIn,
    signOut,
    hasLocalPassphrase,
    resetLocalWorkspace,
    getProjects,
    getProjectBySlug,
    saveProject,
    deleteProject,
    toggleProjectStatus,
    submitInquiry,
    getInquiries,
    updateInquiryStatus,
    deleteInquiry,
    uploadMedia,
    getSettings,
    saveSettings
  };
})();
