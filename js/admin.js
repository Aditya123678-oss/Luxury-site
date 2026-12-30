/* ==========================================================================
   Admin Dashboard Controller
   Real CRUD for Projects, Gallery, Floor Plans, Amenities, Specs, Enquiries
   and Site Settings via window.Backend (Supabase or Local Storage mode).
   ========================================================================== */

(function () {
  const { qs, qsa, esc, resolveAsset, projectUrl, formatDate, slugify, toast } = window.UI;
  const Backend = window.Backend;

  const loginView = qs("#login-view");
  const appView = qs("#app-view");
  const loginForm = qs("#login-form");
  const loginErr = qs("#login-error");
  const loginNote = qs("#login-mode-note");
  const modeBadge = qs("#mode-badge");
  const userEmailEl = qs("#user-email");
  const content = qs("#admin-content");
  const logoutBtn = qs("#logout-btn");
  const navProjCount = qs("#nav-proj-count");
  const navInqCount = qs("#nav-inq-count");

  let activeTab = "overview";
  let projectsCache = [];
  let inquiriesCache = [];
  let settingsCache = {};
  let editingProject = null;

  const isSB = Backend.isSupabaseConfigured();

  loginNote.textContent = isSB
    ? "Connected to Supabase Auth. Sign in with an account listed in public.admin_users."
    : Backend.hasLocalPassphrase()
      ? "Local Workspace Mode (no Supabase URL set yet). Enter your saved local passphrase to unlock."
      : "Local Workspace Mode (no Supabase URL set yet). Choose any passphrase (4+ chars) to create your local admin session.";

  function syncViews() {
    const session = Backend.getSession();
    if (!session) {
      loginView.hidden = false;
      appView.hidden = true;
      return;
    }
    loginView.hidden = true;
    appView.hidden = false;
    userEmailEl.textContent = session.user?.email || "Admin";
    modeBadge.textContent = isSB ? "Supabase Live" : "Local Storage Mode";
    modeBadge.className = "badge " + (isSB ? "published" : "local");
    loadAllAndRender();
  }

  loginForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    loginErr.textContent = "";
    try {
      await Backend.signIn(qs("#login-email").value.trim(), qs("#login-pass").value);
      toast("Signed in");
      syncViews();
    } catch (err) {
      loginErr.textContent = err.message || "Sign in failed.";
    }
  });

  logoutBtn.addEventListener("click", () => {
    Backend.signOut();
    editingProject = null;
    syncViews();
    toast("Signed out");
  });

  qsa(".admin-nav button").forEach((btn) => {
    btn.addEventListener("click", () => {
      editingProject = null;
      activeTab = btn.dataset.tab;
      qsa(".admin-nav button").forEach((b) =>
        b.setAttribute("aria-current", b === btn ? "page" : "false")
      );
      render();
    });
  });

  async function loadAllAndRender() {
    try {
      [projectsCache, inquiriesCache, settingsCache] = await Promise.all([
        Backend.getProjects({ includeDrafts: true }),
        Backend.getInquiries(),
        Backend.getSettings()
      ]);
      navProjCount.textContent = String(projectsCache.length);
      navInqCount.textContent = String(inquiriesCache.filter((i) => i.status === "new").length);
    } catch (err) {
      toast("Error loading data: " + (err.message || ""));
    }
    render();
  }

  function render() {
    if (editingProject) {
      renderProjectEditor(editingProject);
      return;
    }
    if (activeTab === "overview") renderOverview();
    else if (activeTab === "projects") renderProjectsList();
    else if (activeTab === "inquiries") renderInquiries();
    else if (activeTab === "settings") renderSettings();
  }

  function modeNotice() {
    if (isSB) return "";
    return `<div class="admin-note"><strong>Local Workspace Mode:</strong> Changes save immediately to this browser and reflect across the homepage and <code>/projects</code> pages. To share data across devices, run <code>supabase/schema.sql</code> and add your Supabase URL &amp; anon key in <code>js/config.js</code>.</div>`;
  }

  // ---- Overview ----
  function renderOverview() {
    const published = projectsCache.filter((p) => p.status === "published").length;
    const drafts = projectsCache.length - published;
    const newInq = inquiriesCache.filter((i) => i.status === "new").length;

    content.innerHTML = `
      <div class="admin-header">
        <div>
          <span class="eyebrow">Dashboard</span>
          <h1>Portfolio Overview</h1>
        </div>
        <button class="btn solid sm" type="button" id="quick-add-proj">+ Add Project</button>
      </div>

      ${modeNotice()}

      <div class="kpi-grid">
        <div class="kpi-card"><span>Total Projects</span><strong>${projectsCache.length}</strong></div>
        <div class="kpi-card"><span>Published</span><strong>${published}</strong></div>
        <div class="kpi-card"><span>Drafts</span><strong>${drafts}</strong></div>
        <div class="kpi-card"><span>New Enquiries</span><strong>${newInq}</strong></div>
      </div>

      <div class="admin-panel">
        <div class="admin-panel-head">
          <h3>Recent Enquiries</h3>
          <button class="btn sm ghost" type="button" id="go-inq">Manage All</button>
        </div>
        ${
          inquiriesCache.length
            ? `<div class="table-wrap"><table class="admin-table">
                <thead><tr><th>Name</th><th>Project</th><th>Floor</th><th>Status</th><th>Date</th></tr></thead>
                <tbody>
                  ${inquiriesCache
                    .slice(0, 5)
                    .map(
                      (i) => `<tr>
                      <td>${esc(i.name)}<br><small style="color:var(--ink-muted)">${esc(i.email)}</small></td>
                      <td>${esc(i.projectName || "—")}</td>
                      <td>${esc(i.floor || "—")}</td>
                      <td><span class="badge ${i.status === "new" ? "new" : "published"}">${esc(i.status)}</span></td>
                      <td>${formatDate(i.createdAt)}</td>
                    </tr>`
                    )
                    .join("")}
                </tbody>
              </table></div>`
            : `<p style="color:var(--ink-muted);">No enquiries submitted yet. Test submitting the homepage enquiry form to see it arrive here live.</p>`
        }
      </div>
    `;

    qs("#quick-add-proj").addEventListener("click", () => {
      activeTab = "projects";
      editingProject = emptyProject();
      render();
    });
    qs("#go-inq").addEventListener("click", () => {
      activeTab = "inquiries";
      qsa(".admin-nav button").forEach((b) =>
        b.setAttribute("aria-current", b.dataset.tab === "inquiries" ? "page" : "false")
      );
      render();
    });
  }

  // ---- Projects List ----
  function renderProjectsList() {
    content.innerHTML = `
      <div class="admin-header">
        <div>
          <span class="eyebrow">Real Estate Portfolio</span>
          <h1>Projects</h1>
        </div>
        <button class="btn solid sm" type="button" id="add-proj-btn">+ New Project</button>
      </div>

      ${modeNotice()}

      <div class="admin-panel">
        <div class="table-wrap">
          <table class="admin-table">
            <thead>
              <tr><th>Cover</th><th>Project</th><th>Location</th><th>Status</th><th>Updated</th><th>Actions</th></tr>
            </thead>
            <tbody>
              ${projectsCache
                .map(
                  (p) => `<tr>
                  <td><img class="thumb-sm" src="${esc(resolveAsset(p.heroImage || "/assets/1.jpg"))}" alt=""></td>
                  <td><strong>${esc(p.name)}</strong><br><small style="color:var(--ink-muted)">/${esc(p.slug)}</small></td>
                  <td>${esc(p.location || "—")}</td>
                  <td><span class="badge ${p.status}">${esc(p.status)}</span></td>
                  <td>${formatDate(p.updatedAt)}</td>
                  <td>
                    <div class="table-actions">
                      <button class="btn sm ghost" type="button" data-edit="${esc(p.id)}">Edit</button>
                      <button class="btn sm" type="button" data-toggle="${esc(p.id)}">${p.status === "published" ? "Unpublish" : "Publish"}</button>
                      <a class="btn sm ghost" href="${esc(projectUrl(p.slug))}" target="_blank" rel="noopener">View</a>
                      <button class="btn sm danger" type="button" data-del="${esc(p.id)}">Delete</button>
                    </div>
                  </td>
                </tr>`
                )
                .join("")}
            </tbody>
          </table>
        </div>
      </div>
    `;

    qs("#add-proj-btn").addEventListener("click", () => {
      editingProject = emptyProject();
      render();
    });

    qsa("[data-edit]", content).forEach((btn) =>
      btn.addEventListener("click", () => {
        const found = projectsCache.find((p) => p.id === btn.dataset.edit);
        if (found) {
          editingProject = JSON.parse(JSON.stringify(found));
          render();
        }
      })
    );

    qsa("[data-toggle]", content).forEach((btn) =>
      btn.addEventListener("click", async () => {
        try {
          const next = await Backend.toggleProjectStatus(btn.dataset.toggle);
          toast(`Project ${next}`);
          await loadAllAndRender();
        } catch (err) {
          toast("Error: " + err.message);
        }
      })
    );

    qsa("[data-del]", content).forEach((btn) =>
      btn.addEventListener("click", async () => {
        if (!confirm("Delete this project permanently?")) return;
        try {
          await Backend.deleteProject(btn.dataset.del);
          toast("Project deleted");
          await loadAllAndRender();
        } catch (err) {
          toast("Error: " + err.message);
        }
      })
    );
  }

  function emptyProject() {
    return {
      id: "",
      slug: "",
      name: "",
      subtitle: "",
      location: "",
      category: "Sky Residences",
      status: "draft",
      featured: true,
      priceLabel: "Price on Private Request",
      configuration: "",
      heroImage: "/assets/1.jpg",
      heroVideo: "",
      shortDescription: "",
      description: "",
      exterior: "",
      interior: "",
      amenities: [],
      specifications: [],
      floorPlans: [],
      gallery: []
    };
  }

  // ---- Project Editor ----
  function renderProjectEditor(proj) {
    content.innerHTML = `
      <div class="admin-header">
        <div>
          <span class="eyebrow">${proj.id ? "Edit Project" : "New Project"}</span>
          <h1>${esc(proj.name || "Untitled Project")}</h1>
        </div>
        <button class="btn sm ghost" type="button" id="cancel-edit">← Back to Projects</button>
      </div>

      <form id="project-editor-form">
        <div class="admin-panel">
          <h3>Core Details</h3>
          <div class="form-grid" style="margin-top:1rem;">
            <div class="field"><label>Project Name *</label><input name="name" required value="${esc(proj.name)}"></div>
            <div class="field"><label>URL Slug</label><input name="slug" placeholder="auto-generated-from-name" value="${esc(proj.slug)}"></div>
            <div class="field"><label>Subtitle</label><input name="subtitle" value="${esc(proj.subtitle || "")}"></div>
            <div class="field"><label>Location</label><input name="location" value="${esc(proj.location || "")}"></div>
            <div class="field"><label>Category</label><input name="category" value="${esc(proj.category || "Sky Residences")}"></div>
            <div class="field"><label>Configuration</label><input name="configuration" placeholder="e.g. 5 BHK · 20 Floors" value="${esc(proj.configuration || "")}"></div>
            <div class="field"><label>Price Label</label><input name="priceLabel" value="${esc(proj.priceLabel || "Price on Private Request")}"></div>
            <div class="field">
              <label>Publication Status</label>
              <select name="status">
                <option value="published" ${proj.status === "published" ? "selected" : ""}>Published</option>
                <option value="draft" ${proj.status === "draft" ? "selected" : ""}>Draft (Hidden)</option>
              </select>
            </div>
            <div class="field full">
              <label>Hero Image URL or Upload</label>
              <input name="heroImage" id="ed-hero-img" value="${esc(proj.heroImage || "")}" placeholder="/assets/1.jpg">
              <div class="upload-row"><input type="file" accept="image/*" id="upload-hero-img"></div>
            </div>
            <div class="field full">
              <label>Hero Video URL or Upload (Optional MP4)</label>
              <input name="heroVideo" id="ed-hero-vid" value="${esc(proj.heroVideo || "")}" placeholder="/assets/film.mp4">
              <div class="upload-row"><input type="file" accept="video/mp4,video/*" id="upload-hero-vid"></div>
            </div>
            <div class="field full"><label>Short Summary</label><textarea name="shortDescription" rows="2">${esc(proj.shortDescription || "")}</textarea></div>
            <div class="field full"><label>Full Description</label><textarea name="description" rows="3">${esc(proj.description || "")}</textarea></div>
            <div class="field"><label>Exterior Architecture</label><textarea name="exterior" rows="2">${esc(proj.exterior || "")}</textarea></div>
            <div class="field"><label>Interior Craft</label><textarea name="interior" rows="2">${esc(proj.interior || "")}</textarea></div>
          </div>
        </div>

        <div class="admin-panel">
          <div class="admin-panel-head"><h3>Gallery &amp; Videos</h3><button class="btn sm" type="button" id="add-gal">+ Add Media</button></div>
          <div class="repeat-list" id="list-gal"></div>
        </div>

        <div class="admin-panel">
          <div class="admin-panel-head"><h3>Floor Plans</h3><button class="btn sm" type="button" id="add-plan">+ Add Floor Plan</button></div>
          <div class="repeat-list" id="list-plan"></div>
        </div>

        <div class="admin-panel">
          <div class="admin-panel-head"><h3>Amenities</h3><button class="btn sm" type="button" id="add-amen">+ Add Amenity</button></div>
          <div class="repeat-list" id="list-amen"></div>
        </div>

        <div class="admin-panel">
          <div class="admin-panel-head"><h3>Specifications</h3><button class="btn sm" type="button" id="add-spec">+ Add Specification</button></div>
          <div class="repeat-list" id="list-spec"></div>
        </div>

        <div class="btn-row">
          <button class="btn solid" type="submit">Save Project</button>
          <button class="btn ghost" type="button" id="cancel-edit-2">Cancel</button>
        </div>
      </form>
    `;

    const back = () => { editingProject = null; render(); };
    qs("#cancel-edit").addEventListener("click", back);
    qs("#cancel-edit-2").addEventListener("click", back);

    // Media upload helpers
    const hookUpload = (inputId, targetId, folder) => {
      const fileInput = qs("#" + inputId);
      const target = qs("#" + targetId);
      if (!fileInput || !target) return;
      fileInput.addEventListener("change", async () => {
        const f = fileInput.files && fileInput.files[0];
        if (!f) return;
        try {
          const url = await Backend.uploadMedia(f, folder);
          target.value = url;
          toast("File uploaded");
        } catch (err) {
          toast(err.message);
        }
      });
    };
    hookUpload("upload-hero-img", "ed-hero-img", "hero");
    hookUpload("upload-hero-vid", "ed-hero-vid", "videos");

    // Repeating section renderers
    const drawGallery = () => {
      const el = qs("#list-gal");
      el.innerHTML = (proj.gallery || [])
        .map(
          (g, i) => `
        <div class="repeat-row">
          <div class="field"><label>Image URL</label><input data-g="src" data-i="${i}" value="${esc(g.src || "")}"></div>
          <div class="field"><label>Video URL (optional)</label><input data-g="video" data-i="${i}" value="${esc(g.video || "")}"></div>
          <div class="field"><label>Caption</label><input data-g="caption" data-i="${i}" value="${esc(g.caption || "")}"></div>
          <button class="btn sm danger" type="button" data-rm-gal="${i}">Remove</button>
        </div>`
        )
        .join("");
      qsa("[data-g]", el).forEach((inp) => inp.addEventListener("input", () => { proj.gallery[inp.dataset.i][inp.dataset.g] = inp.value; }));
      qsa("[data-rm-gal]", el).forEach((b) => b.addEventListener("click", () => { proj.gallery.splice(Number(b.dataset.rmGal), 1); drawGallery(); }));
    };

    const drawPlans = () => {
      const el = qs("#list-plan");
      el.innerHTML = (proj.floorPlans || [])
        .map(
          (f, i) => `
        <div class="repeat-row">
          <div class="field"><label>Plan Name</label><input data-f="name" data-i="${i}" value="${esc(f.name || "")}"></div>
          <div class="field"><label>Area</label><input data-f="area" data-i="${i}" value="${esc(f.area || "")}"></div>
          <div class="field"><label>Bedrooms</label><input data-f="bedrooms" data-i="${i}" value="${esc(f.bedrooms || "")}"></div>
          <div class="field"><label>Image URL</label><input data-f="image" data-i="${i}" value="${esc(f.image || "")}"></div>
          <div class="field"><label>Notes</label><input data-f="notes" data-i="${i}" value="${esc(f.notes || "")}"></div>
          <button class="btn sm danger" type="button" data-rm-plan="${i}">Remove</button>
        </div>`
        )
        .join("");
      qsa("[data-f]", el).forEach((inp) => inp.addEventListener("input", () => { proj.floorPlans[inp.dataset.i][inp.dataset.f] = inp.value; }));
      qsa("[data-rm-plan]", el).forEach((b) => b.addEventListener("click", () => { proj.floorPlans.splice(Number(b.dataset.rmPlan), 1); drawPlans(); }));
    };

    const drawAmenities = () => {
      const el = qs("#list-amen");
      el.innerHTML = (proj.amenities || [])
        .map(
          (a, i) => `
        <div class="repeat-row">
          <div class="field"><label>Amenity Title</label><input data-a="title" data-i="${i}" value="${esc(a.title || "")}"></div>
          <div class="field"><label>Detail</label><input data-a="detail" data-i="${i}" value="${esc(a.detail || "")}"></div>
          <button class="btn sm danger" type="button" data-rm-amen="${i}">Remove</button>
        </div>`
        )
        .join("");
      qsa("[data-a]", el).forEach((inp) => inp.addEventListener("input", () => { proj.amenities[inp.dataset.i][inp.dataset.a] = inp.value; }));
      qsa("[data-rm-amen]", el).forEach((b) => b.addEventListener("click", () => { proj.amenities.splice(Number(b.dataset.rmAmen), 1); drawAmenities(); }));
    };

    const drawSpecs = () => {
      const el = qs("#list-spec");
      el.innerHTML = (proj.specifications || [])
        .map(
          (s, i) => `
        <div class="repeat-row">
          <div class="field"><label>Label</label><input data-s="label" data-i="${i}" value="${esc(s.label || "")}"></div>
          <div class="field"><label>Value</label><input data-s="value" data-i="${i}" value="${esc(s.value || "")}"></div>
          <button class="btn sm danger" type="button" data-rm-spec="${i}">Remove</button>
        </div>`
        )
        .join("");
      qsa("[data-s]", el).forEach((inp) => inp.addEventListener("input", () => { proj.specifications[inp.dataset.i][inp.dataset.s] = inp.value; }));
      qsa("[data-rm-spec]", el).forEach((b) => b.addEventListener("click", () => { proj.specifications.splice(Number(b.dataset.rmSpec), 1); drawSpecs(); }));
    };

    drawGallery();
    drawPlans();
    drawAmenities();
    drawSpecs();

    qs("#add-gal").addEventListener("click", () => { proj.gallery.push({ src: "/assets/1.jpg", video: "", caption: "", category: "interior" }); drawGallery(); });
    qs("#add-plan").addEventListener("click", () => { proj.floorPlans.push({ name: "", area: "", bedrooms: "", image: "", notes: "" }); drawPlans(); });
    qs("#add-amen").addEventListener("click", () => { proj.amenities.push({ title: "", detail: "" }); drawAmenities(); });
    qs("#add-spec").addEventListener("click", () => { proj.specifications.push({ label: "", value: "" }); drawSpecs(); });

    qs("#project-editor-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const updated = {
        ...proj,
        name: String(fd.get("name") || "").trim(),
        slug: slugify(fd.get("slug") || fd.get("name")),
        subtitle: String(fd.get("subtitle") || "").trim(),
        location: String(fd.get("location") || "").trim(),
        category: String(fd.get("category") || "Sky Residences").trim(),
        configuration: String(fd.get("configuration") || "").trim(),
        priceLabel: String(fd.get("priceLabel") || "").trim(),
        status: String(fd.get("status") || "draft"),
        heroImage: String(fd.get("heroImage") || "").trim(),
        heroVideo: String(fd.get("heroVideo") || "").trim(),
        shortDescription: String(fd.get("shortDescription") || "").trim(),
        description: String(fd.get("description") || "").trim(),
        exterior: String(fd.get("exterior") || "").trim(),
        interior: String(fd.get("interior") || "").trim()
      };
      try {
        await Backend.saveProject(updated);
        editingProject = null;
        toast("Project saved");
        await loadAllAndRender();
      } catch (err) {
        toast("Save failed: " + err.message);
      }
    });
  }

  // ---- Inquiries Management ----
  function renderInquiries() {
    content.innerHTML = `
      <div class="admin-header">
        <div>
          <span class="eyebrow">CRM Inbox</span>
          <h1>Client Enquiries</h1>
        </div>
        <button class="btn sm ghost" type="button" id="export-csv">Export CSV</button>
      </div>

      ${modeNotice()}

      <div class="admin-panel">
        ${
          inquiriesCache.length
            ? `<div class="table-wrap">
                <table class="admin-table">
                  <thead><tr><th>Client</th><th>Project / Floor</th><th>Message</th><th>Visit</th><th>Status</th><th>Action</th></tr></thead>
                  <tbody>
                    ${inquiriesCache
                      .map(
                        (i) => `<tr>
                        <td><strong>${esc(i.name)}</strong><br><small style="color:var(--ink-muted)">${esc(i.email)} · ${esc(i.phone)}</small></td>
                        <td>${esc(i.projectName || "—")}${i.floor ? `<br><small style="color:var(--gold-champagne)">Floor ${esc(i.floor)}</small>` : ""}</td>
                        <td style="max-width:260px;">${esc(i.message)}</td>
                        <td>${esc(i.visitDate || "—")}</td>
                        <td>
                          <select data-inq-status="${esc(i.id)}" style="background:#14110c;border:1px solid var(--border-gold);padding:0.35rem 0.5rem;border-radius:6px;">
                            ${["new", "contacted", "scheduled", "archived"]
                              .map((st) => `<option value="${st}" ${i.status === st ? "selected" : ""}>${st}</option>`)
                              .join("")}
                          </select>
                        </td>
                        <td><button class="btn sm danger" type="button" data-del-inq="${esc(i.id)}">Delete</button></td>
                      </tr>`
                      )
                      .join("")}
                  </tbody>
                </table>
              </div>`
            : `<p style="color:var(--ink-muted);">No enquiries yet.</p>`
        }
      </div>
    `;

    qsa("[data-inq-status]", content).forEach((sel) =>
      sel.addEventListener("change", async () => {
        try {
          await Backend.updateInquiryStatus(sel.dataset.inqStatus, sel.value);
          toast("Enquiry status updated");
          await loadAllAndRender();
        } catch (err) {
          toast("Error: " + err.message);
        }
      })
    );

    qsa("[data-del-inq]", content).forEach((btn) =>
      btn.addEventListener("click", async () => {
        if (!confirm("Delete this enquiry?")) return;
        try {
          await Backend.deleteInquiry(btn.dataset.delInq);
          toast("Enquiry deleted");
          await loadAllAndRender();
        } catch (err) {
          toast("Error: " + err.message);
        }
      })
    );

    qs("#export-csv").addEventListener("click", () => {
      if (!inquiriesCache.length) return toast("No enquiries to export");
      const cols = ["createdAt", "name", "email", "phone", "projectName", "floor", "visitDate", "status", "message"];
      const csv = [
        cols.join(","),
        ...inquiriesCache.map((row) =>
          cols.map((k) => `"${String(row[k] || "").replace(/"/g, '""')}"`).join(",")
        )
      ].join("\n");
      const blob = new Blob([csv], { type: "text/csv" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "aurelia-enquiries.csv";
      a.click();
      URL.revokeObjectURL(a.href);
    });
  }

  // ---- Site Settings ----
  function renderSettings() {
    const s = settingsCache || {};
    content.innerHTML = `
      <div class="admin-header">
        <div>
          <span class="eyebrow">Global Configuration</span>
          <h1>Website Settings</h1>
        </div>
      </div>

      ${modeNotice()}

      <form id="settings-form" class="admin-panel">
        <div class="form-grid">
          <div class="field"><label>Brand Name</label><input name="brandName" value="${esc(s.brandName || "")}"></div>
          <div class="field"><label>Tagline</label><input name="brandTagline" value="${esc(s.brandTagline || "")}"></div>
          <div class="field"><label>Contact Email</label><input name="contactEmail" type="email" value="${esc(s.contactEmail || "")}" placeholder="private@yourdomain.com"></div>
          <div class="field"><label>Contact Phone</label><input name="contactPhone" value="${esc(s.contactPhone || "")}" placeholder="+91 ..."></div>
          <div class="field"><label>WhatsApp Number (digits only)</label><input name="whatsapp" value="${esc(s.whatsapp || "")}" placeholder="919876543210"></div>
          <div class="field"><label>Form Endpoint (optional fallback)</label><input name="formEndpoint" value="${esc(s.formEndpoint || "")}" placeholder="https://formspree.io/f/..."></div>
          <div class="field full"><label>Viewing Gallery Address</label><input name="officeAddress" value="${esc(s.officeAddress || "")}"></div>
        </div>
        <div class="btn-row">
          <button class="btn solid" type="submit">Save Settings</button>
          ${!isSB ? `<button class="btn danger" type="button" id="reset-local">Reset Local Demo Data</button>` : ""}
        </div>
      </form>
    `;

    qs("#settings-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      const next = { ...s, ...Object.fromEntries(new FormData(e.target).entries()) };
      try {
        await Backend.saveSettings(next);
        settingsCache = next;
        toast("Settings saved");
      } catch (err) {
        toast("Error: " + err.message);
      }
    });

    const resetBtn = qs("#reset-local");
    if (resetBtn) {
      resetBtn.addEventListener("click", () => {
        if (!confirm("Reset local projects, enquiries, and settings back to original seed data?")) return;
        Backend.resetLocalWorkspace();
        syncViews();
        toast("Local workspace reset");
      });
    }
  }

  syncViews();
})();
