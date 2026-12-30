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
    toast,
    applyBrand,
    brandName,
    isReducedMotion
  } = window.UI;

  initNav();

  const root = qs("#projects-root");
  const footerLinks = qs("#footer-project-links");
  const lightbox = qs("#proj-lightbox");
  const lbVideo = lightbox ? qs("video", lightbox) : null;
  const lbImg = qs("#proj-lightbox-img");
  const lbCap = qs("#proj-lightbox-cap");

  if (lightbox && lbVideo) {
    qs("button", lightbox).addEventListener("click", () => lightbox.close());
    lightbox.addEventListener("click", (e) => { if (e.target === lightbox) lightbox.close(); });
    lightbox.addEventListener("close", () => {
      lbVideo.pause();
      lbVideo.removeAttribute("src");
      lbVideo.load();
      lbVideo.hidden = false;
      if (lbImg) {
        lbImg.hidden = true;
        lbImg.removeAttribute("src");
      }
    });
  }

  function openVideoLightbox(src, caption) {
    if (!lightbox || !lbVideo) return;
    if (lbImg) {
      lbImg.hidden = true;
      lbImg.removeAttribute("src");
    }
    lbVideo.hidden = false;
    lbVideo.src = resolveAsset(src);
    if (lbCap) lbCap.textContent = caption || "Residence Film";
    lightbox.showModal();
    lbVideo.play().catch(() => {});
  }

  function openImageLightbox(src, alt, caption) {
    if (!lightbox || !lbImg) {
      if (lightbox && lbVideo) openVideoLightbox("", caption);
      return;
    }
    lbVideo.pause();
    lbVideo.removeAttribute("src");
    lbVideo.load();
    lbVideo.hidden = true;
    lbImg.hidden = false;
    lbImg.src = resolveAsset(src);
    lbImg.alt = alt || caption || "Project image";
    if (lbCap) lbCap.textContent = caption || "Project Image";
    lightbox.showModal();
  }

  function openMediaLightbox(item, fallbackTitle) {
    if (!item) return;
    if (item.video) openVideoLightbox(item.video, item.caption || fallbackTitle);
    else openImageLightbox(item.src, item.caption || fallbackTitle, item.caption || fallbackTitle);
  }

  const [projectsResult, settingsResult] = await Promise.allSettled([
    window.Backend.getProjects({ includeDrafts: false }),
    window.Backend.getSettings()
  ]);

  if (settingsResult.status === "fulfilled") {
    applyBrand(settingsResult.value);
  }

  let projects = [];
  if (projectsResult.status === "fulfilled") {
    projects = projectsResult.value;
  } else {
    projects = window.SEED_PROJECTS || [];
  }

  if (footerLinks) {
    footerLinks.innerHTML =
      `<li><a href="${esc(projectsHomeUrl())}">All Projects</a></li>` +
      projects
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

  // Deep links such as /projects/:slug#inquire need to scroll after async render
  if (location.hash) {
    requestAnimationFrame(() => {
      const target = document.getElementById(location.hash.slice(1));
      if (target) target.scrollIntoView({ behavior: isReducedMotion() ? "auto" : "smooth", block: "start" });
    });
  }

  function wireInquiryForm(form, statusEl, meta) {
    if (!form) return;
    const submitBtn = qs('button[type="submit"]', form);
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (statusEl) statusEl.textContent = "Submitting your enquiry…";
      if (submitBtn) submitBtn.disabled = true;
      const data = Object.fromEntries(new FormData(form).entries());
      data.projectSlug = meta.slug;
      data.projectName = meta.name;
      try {
        const res = await window.Backend.submitInquiry(data);
        form.reset();
        if (statusEl) {
          statusEl.textContent = res.savedRemote
            ? "Thank you. Our advisory team will be in touch shortly."
            : "Saved to your workspace enquiries (viewable in /admin). Connect Supabase for live remote delivery.";
        }
        toast("Enquiry submitted");
      } catch {
        if (statusEl) statusEl.textContent = "Could not submit right now. Please try again.";
      } finally {
        if (submitBtn) submitBtn.disabled = false;
      }
    });
  }

  function renderDirectory() {
    document.title = `Portfolio — ${brandName()}`;
    const categories = ["All", ...new Set(projects.map((p) => p.category || "Residence"))];

    root.innerHTML = `
      <section class="projects-hero">
        <div class="container">
          <span class="eyebrow">Signature Developments</span>
          <h1>The ${esc(brandName())} <em class="gold-text" style="font-style:italic;font-weight:300;">Portfolio</em></h1>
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

      <section class="section" id="portfolio-list">
        <div class="container">
          <div class="project-grid" id="all-projects-grid">
            ${projects.map(renderProjectCard).join("")}
          </div>
          ${!projects.length ? `<p style="color:var(--ink-muted)">No published projects yet. Add one in the Admin Dashboard.</p>` : ""}
        </div>
      </section>

      <section id="inquire" class="section contact-section dark">
        <div class="container contact-grid">
          <div class="reveal">
            <span class="eyebrow">Private Appointments</span>
            <h2>Request the Portfolio Dossier</h2>
            <p>Share your details to receive curated brochures, representative layouts, and private viewing opportunities across the collection.</p>
          </div>
          <div class="contact-form-card reveal reveal-delay-1">
            <form id="directory-inquiry-form">
              <div class="form-grid">
                <div class="field">
                  <label for="di-name">Full Name</label>
                  <input id="di-name" name="name" required autocomplete="name" placeholder="Your name">
                </div>
                <div class="field">
                  <label for="di-email">Email Address</label>
                  <input id="di-email" name="email" type="email" required autocomplete="email" placeholder="you@example.com">
                </div>
                <div class="field">
                  <label for="di-phone">Phone Number</label>
                  <input id="di-phone" name="phone" type="tel" required pattern="[0-9+\\(\\)\\- ]{7,20}" autocomplete="tel" placeholder="+91 98765 43210">
                </div>
                <div class="field">
                  <label for="di-visit">Preferred Visit Date</label>
                  <input id="di-visit" name="visit" type="date">
                </div>
                <div class="field full">
                  <label for="di-msg">Message</label>
                  <textarea id="di-msg" name="message" rows="3" required>I would like to receive the portfolio dossier and arrange a private consultation.</textarea>
                </div>
              </div>
              <div class="btn-row">
                <button class="btn solid" type="submit">Request Private Consultation</button>
                <a class="btn ghost" href="/#contact">Flagship Enquiry</a>
              </div>
              <p id="dir-inquiry-status" class="form-status" role="status" style="margin-top:0.85rem;"></p>
            </form>
          </div>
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

    wireInquiryForm(qs("#directory-inquiry-form", root), qs("#dir-inquiry-status", root), {
      slug: "general",
      name: "General Portfolio Enquiry"
    });
  }

  function renderNotFound(missingSlug) {
    document.title = `Project Not Found — ${brandName()}`;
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
    document.title = `${p.name} — ${brandName()}`;
    const heroImg = resolveAsset(p.heroImage || "/assets/1.jpg");
    const heroVid = p.heroVideo ? resolveAsset(p.heroVideo) : "";
    const otherProjects = projects.filter((x) => x.slug !== p.slug).slice(0, 2);
    const amenities = p.amenities || [];
    const specifications = p.specifications || [];
    const floorPlans = p.floorPlans || [];
    const gallery = (p.gallery || []).filter((g) => g && (g.src || g.video));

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
        gallery.length
          ? `
        <section class="section">
          <div class="container">
            <div class="section-head reveal">
              <div>
                <span class="eyebrow">Visual Archive</span>
                <h2>Gallery</h2>
              </div>
              <p>Curated architectural imagery and motion studies. Tap a vignette to preview it in the lightbox.</p>
            </div>
            <div class="gal" id="detail-gal">
              ${gallery
                .map((item, idx) => {
                  const label = item.caption || p.name;
                  const hasImg = Boolean(item.src);
                  return `
                <button type="button" class="reveal${hasImg ? "" : " no-poster"}" data-idx="${idx}" aria-label="${item.video ? "Play film" : "View image"}: ${esc(label)}">
                  ${hasImg ? `<img src="${esc(resolveAsset(item.src))}" alt="${esc(label)}" loading="lazy" decoding="async">` : ""}
                  <div class="gal-cap">
                    <span>${esc(label)}</span>
                    ${item.video ? `<i class="gal-play" aria-hidden="true">▶</i>` : ""}
                  </div>
                </button>`;
                })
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
          ${
            amenities.length
              ? `<div class="amenity-grid">
            ${amenities
              .map(
                (a) => `
              <div class="amenity-card reveal">
                <h3>${esc(a.title)}</h3>
                <p>${esc(a.detail || "")}</p>
              </div>`
              )
              .join("")}
          </div>`
              : `<p class="reveal" style="color:var(--ink-muted)">Amenity details are shared upon private enquiry.</p>`
          }
        </div>
      </section>

      <div class="divider"></div>

      <section class="section">
        <div class="container split-grid">
          <div class="reveal">
            <span class="eyebrow">Technical Sheet</span>
            <h2>Specifications</h2>
            ${
              specifications.length
                ? `<dl class="spec-table">
              ${specifications
                .map((s) => `<div class="spec-row"><dt>${esc(s.label)}</dt><dd>${esc(s.value)}</dd></div>`)
                .join("")}
            </dl>`
                : `<p style="color:var(--ink-muted)">Specifications are confirmed upon private enquiry.</p>`
            }
          </div>
          <div class="reveal reveal-delay-1">
            <span class="eyebrow">Layouts</span>
            <h2>Floor Plans</h2>
            <p style="font-size:0.88rem;color:var(--ink-muted);margin-bottom:1.25rem;">Representative layout impressions. Official architectural drawings and dimensions are shared on enquiry.</p>
            ${
              floorPlans.length
                ? `<div class="plans-grid">
              ${floorPlans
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
            </div>`
                : `<p style="color:var(--ink-muted)">Floor plan drawings are shared upon enquiry.</p>`
            }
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
                  <input id="pi-name" name="name" required autocomplete="name" placeholder="Your name">
                </div>
                <div class="field">
                  <label for="pi-email">Email Address</label>
                  <input id="pi-email" name="email" type="email" required autocomplete="email" placeholder="you@example.com">
                </div>
                <div class="field">
                  <label for="pi-phone">Phone Number</label>
                  <input id="pi-phone" name="phone" type="tel" required pattern="[0-9+\\(\\)\\- ]{7,20}" autocomplete="tel" placeholder="+91 98765 43210">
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

    // Pause decorative hero video for reduced-motion visitors
    const heroVideo = qs(".detail-hero-media video", root);
    if (heroVideo && isReducedMotion()) heroVideo.pause();

    // Wire gallery lightbox (videos and still imagery)
    const detailGal = qs("#detail-gal", root);
    if (detailGal) {
      qsa("button", detailGal).forEach((btn) => {
        btn.addEventListener("click", () => {
          const item = gallery[Number(btn.dataset.idx)];
          openMediaLightbox(item, p.name);
        });
      });
    }

    wireInquiryForm(qs("#project-inquiry-form", root), qs("#pi-status", root), {
      slug: p.slug,
      name: p.name
    });
  }
})();
