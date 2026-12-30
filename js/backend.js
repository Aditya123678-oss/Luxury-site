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

  const localId = (prefix) =>
    `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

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
    const s = readLS(KEYS.session, null);
    if (!s) return null;
    // A leftover local-mode session must never unlock the dashboard once Supabase is enabled.
    if (isSupabaseConfigured() && s.mode !== "supabase") return null;
    return s;
  }

  function setSession(session) {
    if (!session) {
      try { localStorage.removeItem(KEYS.session); } catch {}
      return;
    }
    writeLS(KEYS.session, session);
  }

  function currentToken() {
    const c = cfg();
    const s = getSession();
    return s && s.access_token ? s.access_token : c.supabaseAnonKey;
  }

  function headers(extra = {}) {
    const c = cfg();
    return {
      apikey: c.supabaseAnonKey,
      Authorization: `Bearer ${currentToken()}`,
      "Content-Type": "application/json",
      ...extra
    };
  }

  let refreshPromise = null;
  async function refreshSession() {
    const s = getSession();
    if (!s || s.mode !== "supabase" || !s.refresh_token) return null;
    if (refreshPromise) return refreshPromise;
    const base = cfg().supabaseUrl.replace(/\/+$/, "");
    refreshPromise = (async () => {
      try {
        const res = await fetch(`${base}/auth/v1/token?grant_type=refresh_token`, {
          method: "POST",
          headers: { apikey: cfg().supabaseAnonKey, "Content-Type": "application/json" },
          body: JSON.stringify({ refresh_token: s.refresh_token })
        });
        if (!res.ok) return null;
        const data = await res.json();
        if (!data.access_token) return null;
        const next = {
          ...s,
          access_token: data.access_token,
          refresh_token: data.refresh_token || s.refresh_token,
          expires_at: data.expires_at || Math.floor(Date.now() / 1000) + (data.expires_in || 3600),
          user: { email: data.user?.email || s.user?.email || "" },
          mode: "supabase"
        };
        setSession(next);
        return next;
      } catch {
        return null;
      } finally {
        refreshPromise = null;
      }
    })();
    return refreshPromise;
  }

  function errorMessage(text, status) {
    try {
      const parsed = JSON.parse(text);
      return parsed.message || parsed.error_description || parsed.msg || parsed.error || text;
    } catch {
      return text || `Request failed (${status})`;
    }
  }

  async function sbFetch(path, options = {}, allowRetry = true) {
    const base = cfg().supabaseUrl.replace(/\/+$/, "");
    const res = await fetch(`${base}${path}`, {
      ...options,
      headers: headers(options.headers || {})
    });

    if (res.status === 401 && allowRetry && !String(path).startsWith("/auth/v1/")) {
      const refreshed = await refreshSession();
      if (refreshed) return sbFetch(path, options, false);
    }

    if (!res.ok) {
      const text = await res.text().catch(() => "");
      throw new Error(errorMessage(text, res.status));
    }
    if (res.status === 204) return null;
    const text = await res.text().catch(() => "");
    if (!text) return null;
    const ct = res.headers.get("content-type") || "";
    if (ct.includes("application/json")) {
      try { return JSON.parse(text); } catch { return null; }
    }
    return text;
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

  const bySortOrder = (rows) =>
    (rows || []).slice().sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0));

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
      amenities: bySortOrder(row.project_amenities).map((a) => ({ title: a.title, detail: a.detail || "" })),
      specifications: bySortOrder(row.project_specifications).map((s) => ({ label: s.label, value: s.value })),
      floorPlans: bySortOrder(row.project_floor_plans).map((f) => ({
        name: f.name, area: f.area || "", bedrooms: f.bedrooms || "", notes: f.notes || "", image: f.image_url || ""
      })),
      gallery: bySortOrder(row.project_media).map((m) => ({
        src: m.url || "", video: m.video_url || "", caption: m.caption || "", category: m.category || "interior"
      })),
      updatedAt: row.updated_at || row.updatedAt || new Date().toISOString()
    };
  }

  const CONFLICT_SLUG_MSG = "A project with this URL slug already exists. Choose a different slug.";

  async function saveProject(project) {
    const clean = {
      ...project,
      id: project.id || localId("proj"),
      slug: UI.slugify(project.slug || project.name),
      updatedAt: new Date().toISOString(),
      amenities: Array.isArray(project.amenities) ? project.amenities : [],
      specifications: Array.isArray(project.specifications) ? project.specifications : [],
      floorPlans: Array.isArray(project.floorPlans) ? project.floorPlans : [],
      gallery: Array.isArray(project.gallery) ? project.gallery : []
    };
    if (!clean.name) throw new Error("Project name is required.");
    if (!clean.slug) throw new Error("A valid URL slug is required.");

    if (isSupabaseConfigured()) {
      const payload = toSupabaseProject(clean);
      const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(clean.id);

      const clash = await sbFetch(
        `/rest/v1/projects?select=id&slug=eq.${encodeURIComponent(clean.slug)}&limit=1`
      );
      if (clash && clash.length && (!isUuid || clash[0].id !== clean.id)) {
        throw new Error(CONFLICT_SLUG_MSG);
      }

      let saved;
      try {
        if (isUuid) {
          const rows = await sbFetch(`/rest/v1/projects?id=eq.${encodeURIComponent(clean.id)}`, {
            method: "PATCH",
            headers: { Prefer: "return=representation" },
            body: JSON.stringify(payload)
          });
          saved = rows && rows[0];
        } else {
          const rows = await sbFetch(`/rest/v1/projects`, {
            method: "POST",
            headers: { Prefer: "return=representation" },
            body: JSON.stringify(payload)
          });
          saved = rows && rows[0];
        }
      } catch (err) {
        if (/duplicate|unique|23505/i.test(err.message || "")) throw new Error(CONFLICT_SLUG_MSG);
        throw err;
      }
      if (!saved || !saved.id) throw new Error("The project could not be saved.");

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
          body: JSON.stringify(clean.gallery.map((m, i) => ({ project_id: pid, url: m.src || "", video_url: m.video || "", caption: m.caption || "", category: m.category || "interior", sort_order: i })))
        });
      }

      const full = await sbFetch(
        `/rest/v1/projects?id=eq.${pid}&select=*,project_media(*),project_amenities(*),project_specifications(*),project_floor_plans(*)&limit=1`
      );
      if (full && full.length) return fromSupabaseProject(full[0]);

      return fromSupabaseProject({
        ...saved,
        project_amenities: clean.amenities.map((a, i) => ({ ...a, sort_order: i })),
        project_specifications: clean.specifications.map((s, i) => ({ ...s, sort_order: i })),
        project_floor_plans: clean.floorPlans.map((f, i) => ({
          name: f.name, area: f.area, bedrooms: f.bedrooms, notes: f.notes, image_url: f.image, sort_order: i
        })),
        project_media: clean.gallery.map((m, i) => ({
          url: m.src, video_url: m.video, caption: m.caption, category: m.category, sort_order: i
        }))
      });
    }

    seedIfNeeded();
    const list = readLS(KEYS.projects, []);
    const clash = list.find((p) => p.slug === clean.slug && p.id !== clean.id);
    if (clash) throw new Error(CONFLICT_SLUG_MSG);
    const idx = list.findIndex((p) => p.id === clean.id);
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
      id: localId("inq"),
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

    if (!entry.name || !entry.email || !entry.message) {
      throw new Error("Please provide your name, email, and message.");
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(entry.email)) {
      throw new Error("Please enter a valid email address.");
    }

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

  const INQUIRY_STATUSES = ["new", "contacted", "scheduled", "archived"];

  async function updateInquiryStatus(id, status) {
    if (!INQUIRY_STATUSES.includes(status)) throw new Error("Invalid inquiry status.");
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
      const safeFolder = String(folder || "gallery").replace(/[^a-zA-Z0-9_-]/g, "") || "gallery";
      const safeName = `${safeFolder}/${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
      const doUpload = async () =>
        fetch(`${base}/storage/v1/object/${bucket}/${safeName}`, {
          method: "POST",
          headers: {
            apikey: cfg().supabaseAnonKey,
            Authorization: `Bearer ${currentToken()}`,
            "Content-Type": file.type || "application/octet-stream"
          },
          body: file
        });
      let res = await doUpload();
      if (res.status === 401) {
        const refreshed = await refreshSession();
        if (refreshed) res = await doUpload();
      }
      if (!res.ok) {
        const text = await res.text().catch(() => "");
        throw new Error("Upload failed (" + res.status + ")" + (text ? ": " + errorMessage(text, res.status) : ""));
      }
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
      const rows = await sbFetch(`/rest/v1/site_settings?select=*&order=updated_at.asc&limit=1`);
      if (rows && rows.length) {
        const d = window.DEFAULT_SETTINGS || {};
        return {
          ...d,
          brandName: rows[0].brand_name || d.brandName,
          brandTagline: rows[0].brand_tagline || d.brandTagline,
          contactEmail: rows[0].contact_email || "",
          contactPhone: rows[0].contact_phone || "",
          whatsapp: rows[0].whatsapp || "",
          formEndpoint: rows[0].form_endpoint || "",
          officeAddress: rows[0].office_address || ""
        };
      }
      return { ...(window.DEFAULT_SETTINGS || {}), ...(cfg() || {}) };
    }
    seedIfNeeded();
    return { ...window.DEFAULT_SETTINGS, ...readLS(KEYS.settings, {}) };
  }

  async function saveSettings(next) {
    if (isSupabaseConfigured()) {
      const existing = await sbFetch(`/rest/v1/site_settings?select=id&order=updated_at.asc&limit=1`);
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
      if (existing && existing.length) {
        await sbFetch(`/rest/v1/site_settings?id=eq.${existing[0].id}`, {
          method: "PATCH",
          body: JSON.stringify(body)
        });
      } else {
        await sbFetch(`/rest/v1/site_settings`, {
          method: "POST",
          headers: { Prefer: "return=representation" },
          body: JSON.stringify(body)
        });
      }
      return next;
    }
    seedIfNeeded();
    const merged = { ...(window.DEFAULT_SETTINGS || {}), ...readLS(KEYS.settings, {}), ...next };
    writeLS(KEYS.settings, merged);
    return merged;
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
      if (!data.access_token || !data.user) throw new Error("Sign in failed.");

      // Verify the authenticated user is listed in public.admin_users before
      // granting dashboard access (RLS enforces the same rule for all writes).
      const adminRes = await fetch(
        `${base}/rest/v1/admin_users?select=user_id&user_id=eq.${encodeURIComponent(data.user.id)}&limit=1`,
        {
          headers: {
            apikey: cfg().supabaseAnonKey,
            Authorization: `Bearer ${data.access_token}`
          }
        }
      );
      if (!adminRes.ok) {
        throw new Error("Could not verify admin access. Confirm supabase/schema.sql has been run.");
      }
      const adminRows = await adminRes.json().catch(() => []);
      if (!Array.isArray(adminRows) || !adminRows.length) {
        throw new Error("This account is not authorized for the admin dashboard.");
      }

      setSession({
        access_token: data.access_token,
        refresh_token: data.refresh_token || "",
        expires_at: data.expires_at || Math.floor(Date.now() / 1000) + (data.expires_in || 3600),
        user: { email: data.user.email || email },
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
