/* ==========================================================================
   Shared Utilities — Safe DOM helpers, Reveals, Navigation, Toast, Routing
   ========================================================================== */

(function () {
  const qs = (sel, root = document) => root.querySelector(sel);
  const qsa = (sel, root = document) => [...root.querySelectorAll(sel)];

  const esc = (str) =>
    String(str ?? "").replace(/[&<>"']/g, (m) => (
      { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]
    ));

  const isReducedMotion = () =>
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const isMobileViewport = () =>
    window.matchMedia("(max-width: 900px), (pointer: coarse)").matches;

  function resolveAsset(path) {
    if (!path) return "";
    if (/^(https?:|data:|blob:|\/\/)/i.test(path)) return path;
    // Normalize relative / root paths cleanly for both root and nested routes
    const clean = path.replace(/^\.?\//, "");
    if (location.protocol === "file:") {
      const depth = location.pathname.includes("/projects/") || location.pathname.includes("/admin/") ? "../" : "./";
      return depth + clean;
    }
    return "/" + clean;
  }

  function projectUrl(slug) {
    if (!slug) return location.protocol === "file:" ? "./projects/index.html" : "/projects/";
    // Works on both Vercel clean rewrites (/projects/:slug) and static HTTP servers
    const isLocalStatic = /^(localhost|127\.0\.0\.1)$/i.test(location.hostname) && location.port;
    if (location.protocol === "file:") {
      const prefix = location.pathname.includes("/projects/") ? "./index.html" : "./projects/index.html";
      return `${prefix}?slug=${encodeURIComponent(slug)}`;
    }
    if (isLocalStatic) {
      return `/projects/index.html?slug=${encodeURIComponent(slug)}`;
    }
    return `/projects/${encodeURIComponent(slug)}`;
  }

  function projectsHomeUrl() {
    if (location.protocol === "file:") {
      return location.pathname.includes("/projects/") ? "./index.html" : "./projects/index.html";
    }
    const isLocalStatic = /^(localhost|127\.0\.0\.1)$/i.test(location.hostname) && location.port;
    return isLocalStatic ? "/projects/index.html" : "/projects";
  }

  function getProjectSlugFromLocation() {
    const params = new URLSearchParams(location.search);
    const qSlug = params.get("slug");
    if (qSlug) return qSlug.trim().toLowerCase();

    const path = location.pathname.replace(/\/+$/, "");
    const match = path.match(/\/projects\/([^/]+)$/i);
    if (match && match[1].toLowerCase() !== "index.html") {
      return decodeURIComponent(match[1]).toLowerCase();
    }
    return "";
  }

  let toastTimer = 0;
  function toast(message, duration = 3000) {
    let el = document.getElementById("site-toast");
    if (!el) {
      el = document.createElement("div");
      el.id = "site-toast";
      el.className = "toast";
      el.setAttribute("role", "status");
      el.setAttribute("aria-live", "polite");
      document.body.appendChild(el);
    }
    el.textContent = message;
    el.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("show"), duration);
  }

  function initReveals(root = document) {
    const items = qsa(".reveal", root);
    if (!items.length) return;
    if (isReducedMotion() || !("IntersectionObserver" in window)) {
      items.forEach((el) => el.classList.add("is-visible"));
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            io.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.08, rootMargin: "0px 0px -40px 0px" }
    );
    items.forEach((el) => io.observe(el));
    return io;
  }

  function initNav() {
    const nav = qs(".site-nav");
    if (nav) {
      const updateNav = () => nav.classList.toggle("scrolled", window.scrollY > 36);
      updateNav();
      window.addEventListener("scroll", updateNav, { passive: true });
    }

    const toggle = qs(".nav-toggle");
    const drawer = qs(".mobile-drawer");
    if (!toggle || !drawer) return;

    const closeBtn = qs(".mobile-drawer-close", drawer);
    const setOpen = (open) => {
      drawer.classList.toggle("open", open);
      toggle.setAttribute("aria-expanded", String(open));
      drawer.setAttribute("aria-hidden", String(!open));
      document.body.style.overflow = open ? "hidden" : "";
    };

    toggle.addEventListener("click", () => setOpen(!drawer.classList.contains("open")));
    if (closeBtn) closeBtn.addEventListener("click", () => setOpen(false));
    qsa("a", drawer).forEach((link) => link.addEventListener("click", () => setOpen(false)));
    window.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && drawer.classList.contains("open")) setOpen(false);
    });
  }

  function formatDate(iso) {
    if (!iso) return "—";
    try {
      return new Intl.DateTimeFormat("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric"
      }).format(new Date(iso));
    } catch {
      return iso;
    }
  }

  function slugify(str) {
    return String(str || "")
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");
  }

  function ensureFavicon() {
    if (document.querySelector('link[rel="icon"]')) return;
    const link = document.createElement("link");
    link.rel = "icon";
    link.type = "image/svg+xml";
    link.href =
      "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Ccircle cx='32' cy='32' r='30' fill='%230b0a08' stroke='%23cfae72' stroke-width='2.5'/%3E%3Ctext x='32' y='41' font-family='Georgia,serif' font-size='28' text-anchor='middle' fill='%23ecd7a6'%3EA%3C/text%3E%3C/svg%3E";
    document.head.appendChild(link);
  }

  function renderProjectCard(project) {
    const cover = resolveAsset(project.heroImage || "/assets/1.jpg");
    const href = projectUrl(project.slug);
    return `
      <article class="project-card reveal">
        <a href="${esc(href)}" class="project-card-media" aria-label="Explore ${esc(project.name)}">
          <img src="${esc(cover)}" alt="${esc(project.name)} — ${esc(project.location)}" loading="lazy" decoding="async">
          <span class="project-card-badge">${esc(project.category || "Residence")}</span>
        </a>
        <div class="project-card-body">
          <span class="project-card-loc">${esc(project.location || "Private Location")}</span>
          <h3><a href="${esc(href)}">${esc(project.name)}</a></h3>
          <p>${esc(project.shortDescription || project.description || "")}</p>
          <div class="project-card-meta">
            <span>${esc(project.configuration || "Private Collection")}</span>
            <span>${esc(project.priceLabel || "Price on Request")}</span>
          </div>
          <div class="project-card-foot">
            <a class="btn sm solid" href="${esc(href)}">Explore Project</a>
            <a class="btn sm ghost" href="${esc(href)}#inquire">Enquire</a>
          </div>
        </div>
      </article>
    `;
  }

  ensureFavicon();

  window.UI = {
    qs,
    qsa,
    esc,
    isReducedMotion,
    isMobileViewport,
    resolveAsset,
    projectUrl,
    projectsHomeUrl,
    getProjectSlugFromLocation,
    toast,
    initReveals,
    initNav,
    formatDate,
    slugify,
    renderProjectCard
  };
})();
