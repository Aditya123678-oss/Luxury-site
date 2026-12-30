/* ==========================================================================
   Admin Dashboard Controller
   Real CRUD for Projects, Gallery, Floor Plans, Amenities, Specs, Enquiries
   and Site Settings via window.Backend (Supabase or Local Storage mode).
   ========================================================================== */

(function () {
  const { qs, qsa, esc, resolveAsset, projectUrl, formatDate, slugify, toast, applyBrand } = window.UI;
  const Backend = window.Backend;

  const loginView = qs("#login-view");
  const appView = qs("#app-view");
  const loginForm = qs("#login-form");
  const loginErr = qs("#login-error");
  const loginNote = qs("#login-mode-note");
  const loginSubmit = qs('button[type="submit"]', loginForm);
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

  function updateLoginNote() {
    loginNote.textContent = isSB
      ? "Connected to Supabase Auth. Sign in with an account listed in public.admin_users."
      : Backend.hasLocalPassphrase()
        ? "Local Workspace Mode (no Supabase URL set yet). Enter your saved local passphrase to unlock."
        : "Local Workspace Mode (no Supabase URL set yet). Choose any passphrase (4+ chars) to create your local admin session.";
  }
  updateLoginNote();

  function markNav(tab) {
    qsa(".admin-nav button").forEach((b) =>
      b.setAttribute("aria-current", b.dataset.tab === tab ? "page" : "false")
    );
  }

  function syncViews() {
    const session = Backend.getSession();
    if (!session) {
      loginView.hidden = false;
      appView.hidden = true;
      updateLoginNote();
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
    if (loginSubmit) loginSubmit.disabled = true;
    try {
      await Backend.signIn(qs("#login-email").value.trim(), qs("#login-pass").value);
      toast("Signed in");
      editingProject = null;
      activeTab = "overview";
      markNav("overview");
      syncViews();
    } catch (err) {
      loginErr.textContent = err.message || "Sign in failed.";
    } finally {
      if (loginSubmit) loginSubmit.disabled = false;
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
      markNav(activeTab);
      render();
    });
  });

  async function loadAllAndRender() {
    const results = await Promise.allSettled([
      Backend.getProjects({ includeDrafts: true }),
      Backend.getInquiries(),
      Backend.getSettings()
    ]);
    const [projRes, inqRes, setRes] = results;
    const failures = [];
    if (projRes.status === "fulfilled") projectsCache = projRes.value || [];
    else failures.push("projects: " + (projRes.reason?.message || "failed"));
    if (inqRes.status === "fulfilled") inquiriesCache = inqRes.value || [];
    else failures.push("enquiries: " + (inqRes.reason?.message || "failed"));
    if (setRes.status === "fulfilled") settingsCache = setRes.value || {};
    else failures.push("settings: " + (setRes.reason?.message || "failed"));

    navProjCount.textContent = String(projectsCache.length);
    navInqCount.textContent = String(inquiriesCache.filter((i) => i.status === "new").length);
    if (failures.length) toast("Could not load: " + failures.join(" · "), 5000);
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
      markNav("projects");
      editingProject = emptyProject();
      render();
    });
    qs("#go-inq").addEventListener("click", () => {
      activeTab = "inquiries";
      markNav("inquiries");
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
        ${
          projectsCache.length
            ? `<div class="table-wrap">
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
                  <td><span class="badge ${esc(p.status)}">${esc(p.status)}</span></td>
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
        </div>`
            : `<p style="color:var(--ink-muted);">No projects yet. Use “+ New Project” to create your first listing.</p>`
        }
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
        btn.disabled = true;
        try {
          const next = await Backend.toggleProjectStatus(btn.dataset.toggle);
          toast(`Project ${next}`);
          await loadAllAndRender();
        } catch (err) {
          toast("Error: " + (err.message || "could not update status"));
          btn.disabled = false;
        }
      })
    );

    qsa("[data-del]", content).forEach((btn) =>
      btn.addEventListener("click", async () => {
        if (!confirm("Delete this project permanently?")) return;
        btn.disabled = true;
        try {
          await Backend.deleteProject(btn.dataset.del);
          toast("Project deleted");
          await loadAllAndRender();
        } catch (err) {
          toast("Error: " + (err.message || "could not delete project"));
          btn.disabled = false;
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

      <form id="project-editor-form" novalidate>
        <div class="admin-panel">
          <h3>Core Details</h3>
          <div class="form-grid" style="margin-top:1rem;">
            <div class="field"><label for="ed-name">Project Name *</label><input id="ed-name" name="name" required value="${esc(proj.name)}"></div>
            <div class="field"><label for="ed-slug">URL Slug</label><input id="ed-slug" name="slug" placeholder="auto-generated-from-name" value="${esc(proj.slug)}"></div>
            <div class="field"><label for="ed-subtitle">Subtitle</label><input id="ed-subtitle" name="subtitle" value="${esc(proj.subtitle || "")}"></div>
            <div class="field"><label for="ed-location">Location</label><input id="ed-location" name="location" value="${esc(proj.location || "")}"></div>
            <div class="field"><label for="ed-category">Category</label><input id="ed-category" name="category" value="${esc(proj.category || "Sky Residences")}"></div>
            <div class="field"><label for="ed-config">Configuration</label><input id="ed-config" name="configuration" placeholder="e.g. 5 BHK · 20 Floors" value="${esc(proj.configuration || "")}"></div>
            <div class="field"><label for="ed-price">Price Label</label><input id="ed-price" name="priceLabel" value="${esc(proj.priceLabel || "Price on Private Request")}"></div>
            <div class="field">
              <label for="ed-status">Publication Status</label>
              <select id="ed-status" name="status">
                <option value="published" ${proj.status === "published" ? "selected" : ""}>Published</option>
                <option value="draft" ${proj.status === "draft" ? "selected" : ""}>Draft (Hidden)</option>
              </select>
            </div>
            <div class="field full">
              <label for="ed-hero-img">Hero Image URL or Upload</label>
              <input id="ed-hero-img" name="heroImage" value="${esc(proj.heroImage || "")}" placeholder="/assets/1.jpg">
              <div class="upload-row"><input type="file" accept="image/*" id="upload-hero-img" aria-label="Upload hero image"></div>
            </div>
            <div class="field full">
              <label for="ed-hero-vid">Hero Video URL or Upload (Optional MP4)</label>
              <input id="ed-hero-vid" name="heroVideo" value="${esc(proj.heroVideo || "")}" placeholder="/assets/film.mp4">
              <div class="upload-row"><input type="file" accept="video/mp4,video/*" id="upload-hero-vid" aria-label="Upload hero video"></div>
            </div>
            <div class="field full"><label for="ed-short">Short Summary</label><textarea id="ed-short" name="shortDescription" rows="2">${esc(proj.shortDescription || "")}</textarea></div>
            <div class="field full"><label for="ed-desc">Full Description</label><textarea id="ed-desc" name="description" rows="3">${esc(proj.description || "")}</textarea></div>
            <div class="field"><label for="ed-ext">Exterior Architecture</label><textarea id="ed-ext" name="exterior" rows="2">${esc(proj.exterior || "")}</textarea></div>
            <div class="field"><label for="ed-int">Interior Craft</label><textarea id="ed-int" name="interior" rows="2">${esc(proj.interior || "")}</textarea></div>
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
          <button class="btn solid" type="submit" id="save-project-btn">Save Project</button>
          <button class="btn ghost" type="button" id="cancel-edit-2">Cancel</button>
        </div>
        <p id="editor-status" class="form-status" role="status" style="margin-top:0.85rem;"></p>
      </form>
    `;

    const editorStatus = qs("#editor-status");
    const back = () => {
      editingProject = null;
      activeTab = "projects";
      markNav("projects");
      render();
    };
    qs("#cancel-edit").addEventListener("click", back);
    qs("#cancel-edit-2").addEventListener("click", back);

    // Upload helper: uploads a file and writes the resulting URL into targetId
    const hookUpload = (inputId, targetId, folder) => {
      const fileInput = qs("#" + inputId);
      const target = qs("#" + targetId);
      if (!fileInput || !target) return;
      fileInput.addEventListener("change", async () => {
        const f = fileInput.files && fileInput.files[0];
        if (!f) return;
        fileInput.disabled = true;
        try {
          toast("Uploading " + f.name + "…");
          const url = await Backend.uploadMedia(f, folder);
          target.value = url;
          toast("File uploaded");
        } catch (err) {
          toast(err.message || "Upload failed", 5000);
        } finally {
          fileInput.disabled = false;
          fileInput.value = "";
        }
      });
    };
    hookUpload("upload-hero-img", "ed-hero-img", "hero");
    hookUpload("upload-hero-vid", "ed-hero-vid", "videos");

    // Upload helper for repeating rows: sets proj[listKey][index][field] via callback
    const hookRowUpload = (el, folder, apply) => {
      el.addEventListener("change", async () => {
        const f = el.files && el.files[0];
        if (!f) return;
        el.disabled = true;
        toast("Uploading " + f.name + "…");
        try {
          const url = await Backend.uploadMedia(f, folder);
          apply(url);
          toast("File uploaded");
        } catch (err) {
          toast(err.message || "Upload failed", 5000);
          el.disabled = false;
          el.value = "";
        }
      });
    };

    // Repeating section renderers
    const drawGallery = () => {
      const el = qs("#list-gal");
      if (!proj.gallery.length) {
        el.innerHTML = `<p style="color:var(--ink-muted);font-size:0.86rem;margin:0;">No gallery items yet. Use “+ Add Media” to add images or films.</p>`;
        return;
      }
      el.innerHTML = proj.gallery
        .map(
          (g, i) => `
        <div class="repeat-row">
          <div class="field">
            <label>Image URL</label>
            <input data-g="src" data-i="${i}" value="${esc(g.src || "")}" placeholder="/assets/1.jpg" aria-label="Gallery item ${i + 1} image URL">
            <div class="upload-row"><input type="file" accept="image/*" data-upload-g="src" data-i="${i}" aria-label="Upload gallery item ${i + 1} image"></div>
          </div>
          <div class="field">
            <label>Video URL (optional)</label>
            <input data-g="video" data-i="${i}" value="${esc(g.video || "")}" placeholder="/assets/1.mp4" aria-label="Gallery item ${i + 1} video URL">
            <div class="upload-row"><input type="file" accept="video/mp4,video/*" data-upload-g="video" data-i="${i}" aria-label="Upload gallery item ${i + 1} video"></div>
          </div>
          <div class="field"><label>Caption</label><input data-g="caption" data-i="${i}" value="${esc(g.caption || "")}" aria-label="Gallery item ${i + 1} caption"></div>
          <button class="btn sm danger" type="button" data-rm-gal="${i}">Remove</button>
        </div>`
        )
        .join("");
      qsa("[data-g]", el).forEach((inp) =>
        inp.addEventListener("input", () => { proj.gallery[Number(inp.dataset.i)][inp.dataset.g] = inp.value; })
      );
      qsa("[data-upload-g]", el).forEach((inp) =>
        hookRowUpload(inp, "gallery", (url) => {
          const idx = Number(inp.dataset.i);
          proj.gallery[idx][inp.dataset.uploadG] = url;
          drawGallery();
        })
      );
      qsa("[data-rm-gal]", el).forEach((b) =>
        b.addEventListener("click", () => { proj.gallery.splice(Number(b.dataset.rmGal), 1); drawGallery(); })
      );
    };

    const drawPlans = () => {
      const el = qs("#list-plan");
      if (!proj.floorPlans.length) {
        el.innerHTML = `<p style="color:var(--ink-muted);font-size:0.86rem;margin:0;">No floor plans yet. Use “+ Add Floor Plan” to add one.</p>`;
        return;
      }
      el.innerHTML = proj.floorPlans
        .map(
          (f, i) => `
        <div class="repeat-row">
          <div class="field"><label>Plan Name</label><input data-f="name" data-i="${i}" value="${esc(f.name || "")}" aria-label="Floor plan ${i + 1} name"></div>
          <div class="field"><label>Area</label><input data-f="area" data-i="${i}" value="${esc(f.area || "")}" aria-label="Floor plan ${i + 1} area"></div>
          <div class="field"><label>Bedrooms</label><input data-f="bedrooms" data-i="${i}" value="${esc(f.bedrooms || "")}" aria-label="Floor plan ${i + 1} bedrooms"></div>
          <div class="field">
            <label>Image URL</label>
            <input data-f="image" data-i="${i}" value="${esc(f.image || "")}" placeholder="/assets/v2.jpg" aria-label="Floor plan ${i + 1} image URL">
            <div class="upload-row"><input type="file" accept="image/*" data-upload-f="image" data-i="${i}" aria-label="Upload floor plan ${i + 1} image"></div>
          </div>
          <div class="field"><label>Notes</label><input data-f="notes" data-i="${i}" value="${esc(f.notes || "")}" aria-label="Floor plan ${i + 1} notes"></div>
          <button class="btn sm danger" type="button" data-rm-plan="${i}">Remove</button>
        </div>`
        )
        .join("");
      qsa("[data-f]", el).forEach((inp) =>
        inp.addEventListener("input", () => { proj.floorPlans[Number(inp.dataset.i)][inp.dataset.f] = inp.value; })
      );
      qsa("[data-upload-f]", el).forEach((inp) =>
        hookRowUpload(inp, "plans", (url) => {
          const idx = Number(inp.dataset.i);
          proj.floorPlans[idx][inp.dataset.uploadF] = url;
          drawPlans();
        })
      );
      qsa("[data-rm-plan]", el).forEach((b) =>
        b.addEventListener("click", () => { proj.floorPlans.splice(Number(b.dataset.rmPlan), 1); drawPlans(); })
      );
    };

    const drawAmenities = () => {
      const el = qs("#list-amen");
      if (!proj.amenities.length) {
        el.innerHTML = `<p style="color:var(--ink-muted);font-size:0.86rem;margin:0;">No amenities yet. Use “+ Add Amenity” to add one.</p>`;
        return;
      }
      el.innerHTML = proj.amenities
        .map(
          (a, i) => `
        <div class="repeat-row">
          <div class="field"><label>Amenity Title</label><input data-a="title" data-i="${i}" value="${esc(a.title || "")}" aria-label="Amenity ${i + 1} title"></div>
          <div class="field"><label>Detail</label><input data-a="detail" data-i="${i}" value="${esc(a.detail || "")}" aria-label="Amenity ${i + 1} detail"></div>
          <button class="btn sm danger" type="button" data-rm-amen="${i}">Remove</button>
        </div>`
        )
        .join("");
      qsa("[data-a]", el).forEach((inp) =>
        inp.addEventListener("input", () => { proj.amenities[Number(inp.dataset.i)][inp.dataset.a] = inp.value; })
      );
      qsa("[data-rm-amen]", el).forEach((b) =>
        b.addEventListener("click", () => { proj.amenities.splice(Number(b.dataset.rmAmen), 1); drawAmenities(); })
      );
    };

    const drawSpecs = () => {
      const el = qs("#list-spec");
      if (!proj.specifications.length) {
        el.innerHTML = `<p style="color:var(--ink-muted);font-size:0.86rem;margin:0;">No specifications yet. Use “+ Add Specification” to add one.</p>`;
        return;
      }
      el.innerHTML = proj.specifications
        .map(
          (s, i) => `
        <div class="repeat-row">
          <div class="field"><label>Label</label><input data-s="label" data-i="${i}" value="${esc(s.label || "")}" aria-label="Specification ${i + 1} label"></div>
          <div class="field"><label>Value</label><input data-s="value" data-i="${i}" value="${esc(s.value || "")}" aria-label="Specification ${i + 1} value"></div>
          <button class="btn sm danger" type="button" data-rm-spec="${i}">Remove</button>
        </div>`
        )
        .join("");
      qsa("[data-s]", el).forEach((inp) =>
        inp.addEventListener("input", () => { proj.specifications[Number(inp.dataset.i)][inp.dataset.s] = inp.value; })
      );
      qsa("[data-rm-spec]", el).forEach((b) =>
        b.addEventListener("click", () => { proj.specifications.splice(Number(b.dataset.rmSpec), 1); drawSpecs(); })
      );
    };

    drawGallery();
    drawPlans();
    drawAmenities();
    drawSpecs();

    qs("#add-gal").addEventListener("click", () => {
      proj.gallery.push({ src: "", video: "", caption: "", category: "interior" });
      drawGallery();
    });
    qs("#add-plan").addEventListener("click", () => {
      proj.floorPlans.push({ name: "", area: "", bedrooms: "", image: "", notes: "" });
      drawPlans();
    });
    qs("#add-amen").addEventListener("click", () => {
      proj.amenities.push({ title: "", detail: "" });
      drawAmenities();
    });
    qs("#add-spec").addEventListener("click", () => {
      proj.specifications.push({ label: "", value: "" });
      drawSpecs();
    });

    qs("#project-editor-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      if (editorStatus) editorStatus.textContent = "";
      const fd = new FormData(e.target);
      const name = String(fd.get("name") || "").trim();
      const slug = slugify(fd.get("slug") || name);
      if (!name) {
        if (editorStatus) editorStatus.textContent = "Project name is required.";
        qs("#ed-name").focus();
        return;
      }
      if (!slug) {
        if (editorStatus) editorStatus.textContent = "Enter a valid project name or URL slug (letters and numbers).";
        qs("#ed-slug").focus();
        return;
      }
      const updated = {
        ...proj,
        name,
        slug,
        subtitle: String(fd.get("subtitle") || "").trim(),
        location: String(fd.get("location") || "").trim(),
        category: String(fd.get("category") || "Sky Residences").trim() || "Sky Residences",
        configuration: String(fd.get("configuration") || "").trim(),
        priceLabel: String(fd.get("priceLabel") || "").trim() || "Price on Private Request",
        status: String(fd.get("status") || "draft") === "published" ? "published" : "draft",
        heroImage: String(fd.get("heroImage") || "").trim() || "/assets/1.jpg",
        heroVideo: String(fd.get("heroVideo") || "").trim(),
        shortDescription: String(fd.get("shortDescription") || "").trim(),
        description: String(fd.get("description") || "").trim(),
        exterior: String(fd.get("exterior") || "").trim(),
        interior: String(fd.get("interior") || "").trim(),
        // Drop entirely blank repeating rows
        gallery: proj.gallery.filter((g) => (g.src || "").trim() || (g.video || "").trim()),
        floorPlans: proj.floorPlans.filter((f) => (f.name || "").trim() || (f.image || "").trim()),
        amenities: proj.amenities.filter((a) => (a.title || "").trim()),
        specifications: proj.specifications.filter((s) => (s.label || "").trim() || (s.value || "").trim())
      };
      const saveBtn = qs("#save-project-btn");
      if (saveBtn) saveBtn.disabled = true;
      if (editorStatus) editorStatus.textContent = "Saving…";
      try {
        await Backend.saveProject(updated);
        editingProject = null;
        activeTab = "projects";
        markNav("projects");
        toast("Project saved");
        await loadAllAndRender();
      } catch (err) {
        const msg = err.message || "Save failed";
        if (editorStatus) editorStatus.textContent = msg;
        toast("Save failed: " + msg, 5000);
        if (saveBtn) saveBtn.disabled = false;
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
                          <select data-inq-status="${esc(i.id)}" aria-label="Status for ${esc(i.name)}" style="background:#14110c;border:1px solid var(--border-gold);padding:0.35rem 0.5rem;border-radius:6px;">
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
        sel.disabled = true;
        try {
          await Backend.updateInquiryStatus(sel.dataset.inqStatus, sel.value);
          toast("Enquiry status updated");
          await loadAllAndRender();
        } catch (err) {
          toast("Error: " + (err.message || "could not update"));
          sel.disabled = false;
        }
      })
    );

    qsa("[data-del-inq]", content).forEach((btn) =>
      btn.addEventListener("click", async () => {
        if (!confirm("Delete this enquiry?")) return;
        btn.disabled = true;
        try {
          await Backend.deleteInquiry(btn.dataset.delInq);
          toast("Enquiry deleted");
          await loadAllAndRender();
        } catch (err) {
          toast("Error: " + (err.message || "could not delete"));
          btn.disabled = false;
        }
      })
    );

    qs("#export-csv").addEventListener("click", () => {
      if (!inquiriesCache.length) return toast("No enquiries to export");
      const cols = ["createdAt", "name", "email", "phone", "projectName", "projectSlug", "floor", "visitDate", "status", "message"];
      const csv = [
        cols.join(","),
        ...inquiriesCache.map((row) =>
          cols.map((k) => `"${String(row[k] ?? "").replace(/"/g, '""')}"`).join(",")
        )
      ].join("\r\n");
      const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "aurelia-enquiries.csv";
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      toast("CSV exported");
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
          <div class="field"><label for="set-brand">Brand Name</label><input id="set-brand" name="brandName" value="${esc(s.brandName || "")}"></div>
          <div class="field"><label for="set-tag">Tagline</label><input id="set-tag" name="brandTagline" value="${esc(s.brandTagline || "")}"></div>
          <div class="field"><label for="set-email">Contact Email</label><input id="set-email" name="contactEmail" type="email" value="${esc(s.contactEmail || "")}" placeholder="private@yourdomain.com"></div>
          <div class="field"><label for="set-phone">Contact Phone</label><input id="set-phone" name="contactPhone" value="${esc(s.contactPhone || "")}" placeholder="+91 ..."></div>
          <div class="field"><label for="set-wa">WhatsApp Number (digits only)</label><input id="set-wa" name="whatsapp" value="${esc(s.whatsapp || "")}" placeholder="919876543210"></div>
          <div class="field"><label for="set-endpoint">Form Endpoint (optional fallback)</label><input id="set-endpoint" name="formEndpoint" value="${esc(s.formEndpoint || "")}" placeholder="https://formspree.io/f/..."></div>
          <div class="field full"><label for="set-addr">Viewing Gallery Address</label><input id="set-addr" name="officeAddress" value="${esc(s.officeAddress || "")}"></div>
        </div>
        <div class="btn-row">
          <button class="btn solid" type="submit">Save Settings</button>
          ${!isSB ? `<button class="btn danger" type="button" id="reset-local">Reset Local Demo Data</button>` : ""}
        </div>
        <p id="settings-status" class="form-status" role="status" style="margin-top:0.85rem;"></p>
      </form>
    `;

    qs("#settings-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      const statusEl = qs("#settings-status");
      const btn = qs('button[type="submit"]', e.target);
      if (btn) btn.disabled = true;
      const next = { ...s, ...Object.fromEntries(new FormData(e.target).entries()) };
      try {
        const saved = await Backend.saveSettings(next);
        settingsCache = saved || next;
        applyBrand(settingsCache);
        toast("Settings saved");
        if (statusEl) statusEl.textContent = "Settings saved. They are now live across the site.";
      } catch (err) {
        toast("Error: " + (err.message || "could not save settings"), 5000);
        if (statusEl) statusEl.textContent = err.message || "Could not save settings.";
      } finally {
        if (btn) btn.disabled = false;
      }
    });

    const resetBtn = qs("#reset-local");
    if (resetBtn) {
      resetBtn.addEventListener("click", () => {
        if (!confirm("Reset local projects, enquiries, and settings back to original seed data?")) return;
        Backend.resetLocalWorkspace();
        editingProject = null;
        activeTab = "overview";
        markNav("overview");
        syncViews();
        toast("Local workspace reset");
      });
    }
  }

  syncViews();
})();
