/* ==========================================================================
   Multi-Project Directory & Dynamic Project Detail Renderer
   Handles /projects, /projects/:slug, and /projects/index.html?slug=...
   ========================================================================== */

(async function () {
  const {
    qs,
    qsa,
    esc,
    resolveAsset,
    projectUrl,
    projectsHomeUrl,
    getProjectSlugFromLocation,
    initNav,
    initReveals,
    renderProjectCard,
    toast
  } = window.UI;

  initNav();

  const root = qs("#projects-root");
  const footerLinks = qs("#footer-project-links");
  const lightbox = qs("#proj-lightbox");
  const lbVideo = lightbox ? qs("video", lightbox) : null;
  const lbCap = qs("#proj-lightbox-cap");

  if (lightbox && lbVideo) {
    qs("button", lightbox).addEventListener("click", () => lightbox.close());
    lightbox.addEventListener("click", (e) => { if (e.target === lightbox) lightbox.close(); });
    lightbox.addEventListener("close", () => {
      lbVideo.pause();
      lbVideo.removeAttribute("src");
      lbVideo.load();
    });
  }

  let projects = [];
  try {
    projects = await window.Backend.getProjects({ includeDrafts: false });
  } catch {
    projects = window.SEED_PROJECTS || [];
  }

  if (footerLinks) {
    footerLinks.innerHTML = projects
      .map((p) => `<li><a href="${esc(projectUrl(p.slug))}">${esc(p.name)}</a></li>`)
      .join("");
  }

  const slug = getProjectSlugFromLocation();

  if (!slug) {
    renderDirectory();
  } else {
    const project = projects.find((p) => p.slug === slug);
    if (project) renderDetail(project);
    else renderNotFound(slug);
  }

  function renderDirectory() {
    document.title = "Portfolio — Aurelia Estates";
    const categories = ["All", ...new Set(projects.map((p) => p.category || "Residence"))];

    root.innerHTML = `
      <section class="projects-hero">
        <div class="container">
          <span class="eyebrow">Signature Developments</span>
          <h1>The Aurelia <em class="gold-text" style="font-style:italic;font-weight:300;">Portfolio</em></h1>
          <p style="margin-top:1rem;font-size:1.05rem;">Discover our collection of sky residences, penthouse concepts, and private architectural sanctuaries. Every listing is managed live via the Admin Dashboard.</p>
          <div class="filter-bar" id="cat-filters" role="group" aria-label="Filter projects by category">
            ${categories
              .map(
                (cat, idx) =>
                  `<button type="button" data-cat="${esc(cat)}" aria-pressed="${idx === 0}">${esc(cat)}</button>`
              )
              .join("")}
          </div>
        </div>
      </section>

      <section class="section" id="inquire">
        <div class="container">
          <div class="project-grid" id="all-projects-grid">
            ${projects.map(renderProjectCard).join("")}
          </div>
          ${!projects.length ? `<p style="color:var(--ink-muted)">No published projects yet. Add one in the Admin Dashboard.</p>` : ""}
        </div>
      </section>
    `;

    initReveals(root);

    const filterBtns = qsa("#cat-filters button", root);
    const grid = qs("#all-projects-grid", root);
    filterBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        const cat = btn.dataset.cat;
        filterBtns.forEach((b) => b.setAttribute("aria-pressed", String(b === btn)));
        const filtered = cat === "All" ? projects : projects.filter((p) => (p.category || "Residence") === cat);
        grid.innerHTML = filtered.map(renderProjectCard).join("");
        initReveals(grid);
      });
    });
  }

  function renderNotFound(missingSlug) {
    document.title = "Project Not Found — Aurelia Estates";
    root.innerHTML = `
      <section class="projects-hero" style="min-height:60svh;display:flex;align-items:center;">
        <div class="container">
          <span class="eyebrow">Portfolio</span>
          <h1>Residence Not Found</h1>
          <p style="margin-top:1rem;">We couldn’t find a published project matching <code>${esc(missingSlug)}</code>.</p>
          <div class="btn-row">
            <a class="btn solid" href="${esc(projectsHomeUrl())}">Browse All Projects</a>
            <a class="btn ghost" href="/">Return Home</a>
          </div>
        </div>
      </section>
    `;
  }

  function renderDetail(p) {
    document.title = `${p.name} — Aurelia Estates`;
    const heroImg = resolveAsset(p.heroImage || "/assets/1.jpg");
    const heroVid = p.heroVideo ? resolveAsset(p.heroVideo) : "";
    const otherProjects = projects.filter((x) => x.slug !== p.slug).slice(0, 2);

    root.innerHTML = `
      <section class="detail-hero">
        <div class="detail-hero-media" aria-hidden="true">
          ${
            heroVid
              ? `<video muted loop autoplay playsinline preload="metadata" poster="${esc(heroImg)}"><source src="${esc(heroVid)}" type="video/mp4"></video>`
              : `<img src="${esc(heroImg)}" alt="${esc(p.name)}">`
          }
        </div>
        <div class="container detail-hero-inner">
          <div class="detail-breadcrumbs">
            <a href="/">Home</a><span>/</span>
            <a href="${esc(projectsHomeUrl())}">Projects</a><span>/</span>
            <span>${esc(p.name)}</span>
          </div>
          <h1>${esc(p.name)}</h1>
          <p style="font-size:1.12rem;color:var(--ink-ivory);max-width:60ch;">${esc(p.subtitle || p.shortDescription || "")}</p>
          <div class="detail-quick-stats">
            <div class="detail-stat"><strong>${esc(p.location || "Private Location")}</strong><span>Location</span></div>
            <div class="detail-stat"><strong>${esc(p.configuration || "Private Residences")}</strong><span>Configuration</span></div>
            <div class="detail-stat"><strong>${esc(p.priceLabel || "Price on Request")}</strong><span>Availability</span></div>
          </div>
          <div class="btn-row">
            <a class="btn solid" href="#inquire">Request Private Consultation</a>
            ${p.slug === "luxury-residences" ? `<a class="btn" href="/#tour">Launch Interactive Tour</a>` : ""}
          </div>
        </div>
      </section>

      <section class="section">
        <div class="container">
          <div class="section-head reveal">
            <div>
              <span class="eyebrow">Architectural Overview</span>
              <h2>Vision &amp; Living Experience</h2>
            </div>
          </div>
          <p class="reveal" style="font-size:1.08rem;color:var(--ink-ivory);max-width:74ch;margin-bottom:2.5rem;">${esc(p.description || p.shortDescription || "")}</p>
          <div class="split-grid">
            <div class="panel-card reveal">
              <h3>Exterior Architecture</h3>
              <p>${esc(p.exterior || "Architectural exterior details available upon private consultation.")}</p>
            </div>
            <div class="panel-card reveal reveal-delay-1">
              <h3>Interior Craft</h3>
              <p>${esc(p.interior || "Interior material specifications available upon private consultation.")}</p>
            </div>
          </div>
        </div>
      </section>

      <div class="divider"></div>

      ${
        p.gallery && p.gallery.length
          ? `
        <section class="section">
          <div class="container">
            <div class="section-head reveal">
              <div>
                <span class="eyebrow">Visual Archive</span>
                <h2>Gallery</h2>
              </div>
              <p>Curated architectural imagery and motion studies. Tap items with a play icon to watch the film.</p>
            </div>
            <div class="gal" id="detail-gal">
              ${p.gallery
                .map(
                  (item, idx) => `
                <button type="button" class="reveal" data-idx="${idx}">
                  <img src="${esc(resolveAsset(item.src))}" alt="${esc(item.caption || p.name)}" loading="lazy" decoding="async">
                  <div class="gal-cap">
                    <span>${esc(item.caption || p.name)}</span>
                    ${item.video ? `<i class="gal-play" aria-hidden="true">▶</i>` : ""}
                  </div>
                </button>`
                )
                .join("")}
            </div>
          </div>
        </section>
        <div class="divider"></div>`
          : ""
      }

      <section class="section">
        <div class="container">
          <div class="section-head reveal">
            <div>
              <span class="eyebrow">Lifestyle &amp; Craft</span>
              <h2>Amenities</h2>
            </div>
          </div>
          <div class="amenity-grid">
            ${(p.amenities || [])
              .map(
                (a) => `
              <div class="amenity-card reveal">
                <h3>${esc(a.title)}</h3>
                <p>${esc(a.detail || "")}</p>
              </div>`
              )
              .join("")}
          </div>
        </div>
      </section>

      <div class="divider"></div>

      <section class="section">
        <div class="container split-grid">
          <div class="reveal">
            <span class="eyebrow">Technical Sheet</span>
            <h2>Specifications</h2>
            <dl class="spec-table">
              ${(p.specifications || [])
                .map((s) => `<div class="spec-row"><dt>${esc(s.label)}</dt><dd>${esc(s.value)}</dd></div>`)
                .join("")}
            </dl>
          </div>
          <div class="reveal reveal-delay-1">
            <span class="eyebrow">Layouts</span>
            <h2>Floor Plans</h2>
            <div class="plans-grid">
              ${(p.floorPlans || [])
                .map(
                  (f) => `
                <article class="plan-card">
                  ${f.image ? `<img src="${esc(resolveAsset(f.image))}" alt="${esc(f.name)}" loading="lazy">` : ""}
                  <div class="plan-card-body">
                    <h3>${esc(f.name)}</h3>
                    <div class="plan-meta">
                      <span>${esc(f.bedrooms || "Custom")}</span>
                      <span>${esc(f.area || "On Enquiry")}</span>
                    </div>
                    <p style="font-size:0.88rem;color:var(--ink-muted);">${esc(f.notes || "")}</p>
                  </div>
                </article>`
                )
                .join("")}
            </div>
          </div>
        </div>
      </section>

      <section id="inquire" class="section contact-section dark">
        <div class="container contact-grid">
          <div class="reveal">
            <span class="eyebrow">Private Enquiry</span>
            <h2>Enquire About ${esc(p.name)}</h2>
            <p>Submit your details to receive the private brochure, floor schedules, pricing guidance, and available viewing appointments for ${esc(p.name)}.</p>
          </div>
          <div class="contact-form-card reveal reveal-delay-1">
            <form id="project-inquiry-form">
              <div class="form-grid">
                <div class="field">
                  <label for="pi-name">Full Name</label>
                  <input id="pi-name" name="name" required placeholder="Your name">
                </div>
                <div class="field">
                  <label for="pi-email">Email Address</label>
                  <input id="pi-email" name="email" type="email" required placeholder="you@example.com">
                </div>
                <div class="field">
                  <label for="pi-phone">Phone Number</label>
                  <input id="pi-phone" name="phone" type="tel" required pattern="[0-9+() \\-]{7,20}" placeholder="+91 98765 43210">
                </div>
                <div class="field">
                  <label for="pi-visit">Preferred Visit Date</label>
                  <input id="pi-visit" name="visit" type="date">
                </div>
                <div class="field full">
                  <label for="pi-msg">Message</label>
                  <textarea id="pi-msg" name="message" rows="3" required>I would like to request details and a private consultation for ${esc(p.name)}.</textarea>
                </div>
              </div>
              <div class="btn-row">
                <button class="btn solid" type="submit">Submit Private Enquiry</button>
                <a class="btn ghost" href="${esc(projectsHomeUrl())}">Back to Portfolio</a>
              </div>
              <p id="pi-status" class="form-status" role="status" style="margin-top:0.85rem;"></p>
            </form>
          </div>
        </div>
      </section>

      ${
        otherProjects.length
          ? `
        <section class="section">
          <div class="container">
            <div class="section-head reveal">
              <div>
                <span class="eyebrow">Explore Further</span>
                <h2>More in the Portfolio</h2>
              </div>
            </div>
            <div class="project-grid">${otherProjects.map(renderProjectCard).join("")}</div>
          </div>
        </section>`
          : ""
      }
    `;

    initReveals(root);

    // Wire gallery video lightbox
    const detailGal = qs("#detail-gal", root);
    if (detailGal && lightbox && lbVideo) {
      qsa("button", detailGal).forEach((btn) => {
        btn.addEventListener("click", () => {
          const item = p.gallery[Number(btn.dataset.idx)];
          if (!item || !item.video) return;
          lbVideo.src = resolveAsset(item.video);
          if (lbCap) lbCap.textContent = item.caption || p.name;
          lightbox.showModal();
          lbVideo.play().catch(() => {});
        });
      });
    }

    // Wire project inquiry form
    const form = qs("#project-inquiry-form", root);
    const status = qs("#pi-status", root);
    if (form) {
      form.addEventListener("submit", async (e) => {
        e.preventDefault();
        status.textContent = "Submitting your enquiry…";
        const data = Object.fromEntries(new FormData(form).entries());
        data.projectSlug = p.slug;
        data.projectName = p.name;
        try {
          const res = await window.Backend.submitInquiry(data);
          form.reset();
          status.textContent = res.savedRemote
            ? "Thank you. Our advisory team will be in touch shortly."
            : "Saved to your workspace enquiries (viewable in /admin). Connect Supabase for live remote delivery.";
          toast("Enquiry submitted");
        } catch {
          status.textContent = "Could not submit right now. Please try again.";
        }
      });
    }
  }
})();
