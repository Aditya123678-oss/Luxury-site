/* ==========================================================================
   Homepage Engine — Unified Tour Loop, Hero Video, Floor Picker, Magnifier,
   Canvas Invitation Card, Gallery Lightbox, Portfolio, Form & Concierge Chat
   ========================================================================== */

(function () {
  const {
    qs,
    qsa,
    esc,
    isReducedMotion,
    isMobileViewport,
    resolveAsset,
    projectUrl,
    projectsHomeUrl,
    toast,
    initReveals,
    initNav,
    brandName,
    applyBrand,
    renderProjectCard
  } = window.UI;

  initNav();
  initReveals();

  const still = isReducedMotion();
  const phone = isMobileViewport();

  // ---- Shared Tour State (read safely by concierge.js) ----
  const tourState = { pos: 0, shown: -1, active: false };
  window.TOUR_STATE = tourState;

  // ---- 1. Hero Ambient Video (visibility-aware so two heavy videos never fight) ----
  const hero = qs("#hero");
  const heroVideo = qs("#hero-video");
  if (heroVideo && hero) {
    let heroInView = false;
    if (still) {
      heroVideo.pause();
    } else if ("IntersectionObserver" in window) {
      const heroIO = new IntersectionObserver(
        ([entry]) => {
          heroInView = entry.isIntersecting;
          if (entry.isIntersecting && !document.hidden) {
            heroVideo.play().catch(() => {});
          } else {
            heroVideo.pause();
          }
        },
        { threshold: 0.08 }
      );
      heroIO.observe(hero);
      document.addEventListener("visibilitychange", () => {
        if (document.hidden) {
          if (!heroVideo.paused) heroVideo.pause();
        } else if (heroInView) {
          heroVideo.play().catch(() => {});
        }
      });
    }

    // Subtle GPU-only parallax on hero media
    if (!still && !phone) {
      let heroRaf = 0;
      const onHeroScroll = () => {
        if (heroRaf) return;
        heroRaf = requestAnimationFrame(() => {
          heroRaf = 0;
          const y = window.scrollY;
          if (y < window.innerHeight * 1.2) {
            heroVideo.style.transform = `translate3d(0, ${y * 0.16}px, 0) scale(1.04)`;
          }
        });
      };
      window.addEventListener("scroll", onHeroScroll, { passive: true });
    }
  }

  // ---- 2. Unified Cinematic Walkthrough (#tour) ----
  const rooms = [
    ["Arrival", "From the curved sky balcony into the living and dining space."],
    ["The living room", "A sculpted cream lounge beside the dining salon and skyline glazing."],
    ["The kitchen", "A marble-finish island kitchen with illuminated timber shelving."],
    ["The bedroom and bath", "Floor-to-ceiling windows, calm stone surfaces, and a freestanding tub."]
  ];

  const tour = qs("#tour");
  const stage = tour ? qs(".stage", tour) : null;
  const screen = tour ? qs(".screen", tour) : null;
  const cap = tour ? qs(".cap", tour) : null;
  const capTitle = cap ? qs("h3", cap) : null;
  const capBody = cap ? qs("p", cap) : null;
  const vids = tour ? qsa("video", tour) : [];
  const bars = tour ? qsa(".rail b", tour) : [];
  const autoBtn = qs("#auto");

  let tourRaf = 0;
  let tourInView = false;
  let glideRaf = 0;
  let glideLast = 0;
  let glidePos = 0;
  let thumbButtons = [];

  function stopAuto() {
    if (glideRaf) cancelAnimationFrame(glideRaf);
    glideRaf = 0;
    if (autoBtn) {
      autoBtn.textContent = "Play the tour";
      autoBtn.setAttribute("aria-pressed", "false");
    }
  }

  // Preserve mobile sequential clip playback identically to original site
  if (phone && vids.length) {
    const f = vids[0];
    vids.slice(1).forEach((v) => {
      v.removeAttribute("src");
      v.remove();
    });
    vids.length = 1;
    const firstSrc = resolveAsset("assets/s1.mp4");
    if (f.src !== firstSrc) f.src = firstSrc;
    f.loop = false;
    f.dataset.k = "0";
    f.go = (n) => {
      const idx = ((n % 4) + 4) % 4;
      const nextSrc = resolveAsset(`assets/s${idx + 1}.mp4`);
      f.dataset.k = String(idx);
      delete f.dataset.held;
      if (f.src !== nextSrc) f.src = nextSrc;
      f.play().catch(() => { f.controls = true; });
    };
    f.onended = () => f.go(Number(f.dataset.k) + 1);
    f.muted = true;
    f.preload = "auto";
    f.classList.add("on");
    f.addEventListener("click", () => {
      if (f.paused) {
        delete f.dataset.held;
        f.play().catch(() => {});
      } else {
        f.dataset.held = "1";
        f.pause();
      }
    });
    document.body.classList.add("filmmode");
  }

  // Build room thumbnails
  if (stage) {
    let th = document.getElementById("thumbs");
    if (!th) {
      th = document.createElement("div");
      th.id = "thumbs";
      stage.appendChild(th);
    }
    const labels = ["Balcony", "Living room", "Kitchen", "Bedroom & bath"];
    const span = () => Math.max(tour.offsetHeight - window.innerHeight, 1);

    labels.forEach((label, i) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.setAttribute("aria-label", label);
      btn.setAttribute("aria-current", i === 0 ? "true" : "false");
      btn.style.backgroundImage = `url(${resolveAsset(`assets/${i + 1}.jpg`)})`;
      const s = document.createElement("span");
      s.textContent = label;
      btn.appendChild(s);
      btn.addEventListener("click", () => {
        stopAuto();
        if (document.body.classList.contains("filmmode") && vids[0] && vids[0].go) {
          vids[0].go(i);
          return;
        }
        window.scrollTo({ top: tour.offsetTop + ((i + 0.04) / 3.999) * span(), behavior: "instant" });
        tourState.pos = i + 0.04;
        ensureTourLoop();
      });
      th.appendChild(btn);
      thumbButtons.push(btn);
    });
  }

  // Single unified requestAnimationFrame loop (replaces duplicate tick() + film() loops)
  function tourFrame() {
    tourRaf = 0;
    if (!tour || !vids.length) return;

    const r = tour.getBoundingClientRect();
    const span = Math.max(tour.offsetHeight - window.innerHeight, 1);
    const to = Math.min(Math.max(-r.top / span, 0), 1) * 3.999;

    if (phone) {
      const f = vids[0];
      tourState.pos = Number(f.dataset.k || 0) + Math.min((f.currentTime || 0) / (f.duration || 4), 0.999);
    } else if (still) {
      tourState.pos = to;
    } else {
      tourState.pos += (to - tourState.pos) * 0.09;
    }

    const i = Math.min(Math.max(Math.floor(tourState.pos), 0), 3);
    const v = phone ? vids[0] : vids[i];

    // Switch scene caption, active video & active thumbnail
    if (i !== tourState.shown) {
      tourState.shown = i;
      if (!phone) {
        vids.forEach((x, n) => x.classList.toggle("on", n === i));
      }
      if (capTitle) capTitle.textContent = rooms[i][0];
      if (capBody) capBody.textContent = rooms[i][1];
      if (cap) {
        cap.classList.remove("in");
        requestAnimationFrame(() => cap.classList.add("in"));
      }
      thumbButtons.forEach((b, idx) => b.setAttribute("aria-current", String(idx === i)));

      [v, vids[i + 1]].forEach((x) => {
        if (x && x.preload !== "auto") {
          x.preload = "auto";
          x.load();
        }
      });
    }

    // Progress bars
    bars.forEach((b, n) => {
      b.style.transform = `scaleX(${Math.min(Math.max(tourState.pos - n, 0), 1)})`;
    });

    // Clip-path architectural arch reveal + subtle zoom
    if (screen && !still && !phone) {
      const open = Math.min(Math.max(-r.top / (span * 0.08), 0), 1);
      const frac = tourState.pos % 1;
      screen.style.setProperty("--in", `${(1 - open) * 5.5}%`);
      screen.style.setProperty("--rad", `${(1 - open) * 180}px`);
      screen.style.setProperty("--z", String(1.02 + frac * 0.055));
      screen.style.setProperty("--x", `${35 + frac * 30}%`);
    }

    // Touring state flag for concierge & mobile dock
    const isTouring = r.top < window.innerHeight * 0.35 && r.bottom > window.innerHeight * 0.65;
    if (isTouring !== tourState.active) {
      tourState.active = isTouring;
      document.body.classList.toggle("touring", isTouring);
      window.dispatchEvent(new CustomEvent("tourstate", { detail: { active: isTouring, pos: tourState.pos } }));
    }

    // Sync video time or playback
    const t = (tourState.pos - i) * ((v.duration || 4) - 0.05);
    if (phone) {
      const on = r.top < window.innerHeight && r.bottom > 0;
      if (on && !still) {
        if (v.paused && !v.ended && !v.dataset.held) v.play().catch(() => { v.controls = true; });
      } else if (!v.paused) {
        v.pause();
      }
    } else if (!v.seeking && v.readyState >= 1 && Math.abs(v.currentTime - t) > 0.03) {
      v.currentTime = t;
    }

    // Keep animating only while tour is visible or still easing
    const settling = !phone && !still && Math.abs(to - tourState.pos) > 0.002;
    if ((tourInView || settling) && !document.hidden) {
      tourRaf = requestAnimationFrame(tourFrame);
    }
  }

  function ensureTourLoop() {
    if (!tourRaf && !document.hidden) {
      tourRaf = requestAnimationFrame(tourFrame);
    }
  }

  if (tour) {
    // Run initial frame so caption & poster state are populated immediately
    ensureTourLoop();

    if ("IntersectionObserver" in window) {
      const tourIO = new IntersectionObserver(
        ([entry]) => {
          tourInView = entry.isIntersecting;
          if (tourInView) {
            ensureTourLoop();
          } else {
            tourState.active = false;
            document.body.classList.remove("touring");
            if (phone && vids[0] && !vids[0].paused) vids[0].pause();
          }
        },
        { rootMargin: "120px 0px" }
      );
      tourIO.observe(tour);
    } else {
      tourInView = true;
    }

    window.addEventListener("scroll", ensureTourLoop, { passive: true });
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) {
        if (tourRaf) { cancelAnimationFrame(tourRaf); tourRaf = 0; }
        stopAuto();
        if (heroVideo && !heroVideo.paused) heroVideo.pause();
        if (phone && vids[0] && !vids[0].paused) vids[0].pause();
      } else {
        if (tourInView) ensureTourLoop();
      }
    });
  }

  // Auto-glide Tour Button (hidden for reduced-motion visitors)
  if (autoBtn && still) {
    autoBtn.hidden = true;
  } else if (autoBtn && tour) {
    const glide = (now) => {
      const end = tour.offsetTop + tour.offsetHeight - window.innerHeight;
      const dt = Math.min(now - (glideLast || now), 50);
      glideLast = now;
      glidePos += ((end - tour.offsetTop) * dt) / 22000;
      window.scrollTo({ top: glidePos, behavior: "instant" });
      if (glidePos < end) {
        glideRaf = requestAnimationFrame(glide);
      } else {
        stopAuto();
      }
    };

    autoBtn.addEventListener("click", () => {
      if (glideRaf) return stopAuto();
      const end = tour.offsetTop + tour.offsetHeight - window.innerHeight;
      glidePos = window.scrollY >= tour.offsetTop && window.scrollY < end - 5 ? window.scrollY : tour.offsetTop;
      glideLast = 0;
      autoBtn.textContent = "Pause the tour";
      autoBtn.setAttribute("aria-pressed", "true");
      glideRaf = requestAnimationFrame(glide);
    });

    ["wheel", "touchstart", "keydown"].forEach((ev) =>
      window.addEventListener(ev, (e) => {
        if (glideRaf && e.target !== autoBtn) stopAuto();
      }, { passive: true })
    );
  }

  // ---- 3. Interactive 20-Floor Selector (#floors) ----
  const floors = qs("#floors");
  const chosen = qs("#chosen");
  const askLink = qs("#ask");
  const floorTier = qs("#floor-tier");
  const floorElevation = qs("#floor-elevation");
  const floorNumberOut = qs("#floor-num");
  const msgInput = qs('#form [name="message"]');
  let selectedFloor = "";

  if (floors) {
    for (let n = 1; n <= 20; n++) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.textContent = String(n);
      btn.setAttribute("aria-label", `Floor ${n}`);
      btn.setAttribute("aria-pressed", "false");
      btn.addEventListener("click", () => {
        selectedFloor = String(n);
        qsa("button", floors).forEach((x) => x.setAttribute("aria-pressed", String(x === btn)));
        if (chosen) chosen.textContent = `Floor ${n} selected`;
        if (askLink) askLink.textContent = `Enquire about floor ${n}`;
        if (floorNumberOut) floorNumberOut.textContent = `${n} / 20`;
        if (floorTier) floorTier.textContent = n <= 6 ? "Lower Rise" : n <= 14 ? "Mid Skyline" : "High Crown";
        if (floorElevation) floorElevation.textContent = n <= 6 ? "Canopy & City" : n <= 14 ? "Elevated Panorama" : "Peak Horizon";
        if (msgInput) {
          msgInput.value = `I would like to know about a 5BHK residence on floor ${n}.`;
        }
      });
      floors.appendChild(btn);
    }
  }

  // ---- 4. Room Magnifier Lens (#lens + #tabs) ----
  const lens = qs("#lens");
  const tabs = qs("#tabs");
  const roomLabels = ["Balcony", "Living and dining", "Kitchen", "Bedroom", "Bathroom"];
  let activeLensImage = resolveAsset("assets/v2.jpg");

  if (lens && tabs) {
    const glass = lens.firstElementChild;
    const setLensImage = (url) => {
      activeLensImage = url;
      lens.style.backgroundImage = `url(${url})`;
      if (glass) glass.style.backgroundImage = `url(${url})`;
    };

    roomLabels.forEach((label, i) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "btn";
      btn.textContent = label;
      btn.setAttribute("aria-pressed", "false");
      btn.addEventListener("click", () => {
        setLensImage(resolveAsset(`assets/v${i + 1}.jpg`));
        qsa("button", tabs).forEach((x) => x.setAttribute("aria-pressed", String(x === btn)));
      });
      tabs.appendChild(btn);
    });
    // Start directly on Living and dining (v2.jpg) — no wasted 2.jpg fetch
    if (tabs.children[1]) tabs.children[1].click();

    const moveLens = (e) => {
      if (!glass) return;
      const r = lens.getBoundingClientRect();
      const x = Math.min(Math.max(e.clientX - r.left, 0), r.width);
      const y = Math.min(Math.max(e.clientY - r.top, 0), r.height);
      const size = glass.offsetWidth || 190;
      const half = size / 2;
      const zoom = 2.2;
      glass.style.display = "block";
      glass.style.transform = `translate3d(${x - half}px, ${y - half}px, 0)`;
      glass.style.backgroundSize = `${r.width * zoom}px ${r.height * zoom}px`;
      glass.style.backgroundPosition = `${half - x * zoom}px ${half - y * zoom}px`;
    };

    lens.addEventListener("pointermove", moveLens);
    lens.addEventListener("pointerdown", moveLens);
    lens.addEventListener("pointerleave", () => {
      if (glass) glass.style.display = "none";
    });
  }

  // ---- 5. Canvas API Private Invitation Card (#make) ----
  const makeBtn = qs("#make");
  const downloadBtn = qs("#download-card");
  const whoInput = qs("#who");
  const cardImg = qs("#card");
  const cardPlaceholder = qs("#card-placeholder");
  const hint = qs("#hint");
  let lastCardDataUrl = "";

  if (makeBtn && whoInput && cardImg) {
    makeBtn.addEventListener("click", async () => {
      const name = whoInput.value.trim();
      if (!name) {
        if (hint) hint.textContent = "Please enter your name first.";
        whoInput.focus();
        return;
      }

      if (hint) hint.textContent = "Crafting your bespoke invitation…";
      try {
        if (document.fonts && document.fonts.ready) {
          await document.fonts.ready;
        }
      } catch {}

      const img = new Image();
      img.onload = () => {
        const W = 1080;
        const H = 1350;
        const c = document.createElement("canvas");
        c.width = W;
        c.height = H;
        const ctx = c.getContext("2d");

        // Deep charcoal gradient background
        const bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, "#19150f");
        bg.addColorStop(0.5, "#0e0c09");
        bg.addColorStop(1, "#090806");
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);

        // Aspect-safe cover crop for architectural hero image
        const imgX = 72;
        const imgY = 76;
        const imgW = W - 144;
        const imgH = 740;
        const imgRatio = img.width / img.height;
        const targetRatio = imgW / imgH;
        let sx = 0, sy = 0, sw = img.width, sh = img.height;
        if (imgRatio > targetRatio) {
          sw = img.height * targetRatio;
          sx = (img.width - sw) / 2;
        } else {
          sh = img.width / targetRatio;
          sy = (img.height - sh) / 2;
        }

        ctx.save();
        ctx.beginPath();
        ctx.roundRect ? ctx.roundRect(imgX, imgY, imgW, imgH, [240, 240, 8, 8]) : ctx.rect(imgX, imgY, imgW, imgH);
        ctx.clip();
        ctx.drawImage(img, sx, sy, sw, sh, imgX, imgY, imgW, imgH);

        // Soft bottom scrim over photograph
        const scrim = ctx.createLinearGradient(0, imgY + imgH * 0.55, 0, imgY + imgH);
        scrim.addColorStop(0, "rgba(14,12,9,0)");
        scrim.addColorStop(1, "rgba(14,12,9,0.72)");
        ctx.fillStyle = scrim;
        ctx.fillRect(imgX, imgY, imgW, imgH);
        ctx.restore();

        // Double hairline champagne gold frames
        ctx.strokeStyle = "rgba(207, 174, 114, 0.52)";
        ctx.lineWidth = 2;
        ctx.strokeRect(36, 36, W - 72, H - 72);
        ctx.strokeStyle = "rgba(207, 174, 114, 0.22)";
        ctx.lineWidth = 1;
        ctx.strokeRect(48, 48, W - 96, H - 96);

        // Gold arch border around photograph
        ctx.strokeStyle = "rgba(236, 215, 166, 0.45)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect ? ctx.roundRect(imgX, imgY, imgW, imgH, [240, 240, 8, 8]) : ctx.rect(imgX, imgY, imgW, imgH);
        ctx.stroke();

        // Header eyebrow
        ctx.fillStyle = "#cfae72";
        ctx.textAlign = "center";
        ctx.font = "500 22px Manrope, sans-serif";
        ctx.fillText("PRIVATE VIEWING INVITATION", W / 2, 875);

        // Divider rule
        ctx.strokeStyle = "rgba(207, 174, 114, 0.48)";
        ctx.beginPath();
        ctx.moveTo(W / 2 - 90, 902);
        ctx.lineTo(W / 2 + 90, 902);
        ctx.stroke();

        // Guest Name (auto-scaled to fit cleanly)
        ctx.fillStyle = "#f3ede1";
        let fontSize = 72;
        ctx.font = `400 ${fontSize}px "Cormorant Garamond", Marcellus, Georgia, serif`;
        while (ctx.measureText(name).width > W - 180 && fontSize > 40) {
          fontSize -= 2;
          ctx.font = `400 ${fontSize}px "Cormorant Garamond", Marcellus, Georgia, serif`;
        }
        ctx.fillText(name, W / 2, 995);

        // Invitation copy
        ctx.fillStyle = "#d5cbba";
        ctx.font = "300 30px Manrope, sans-serif";
        ctx.fillText("You are personally invited to experience", W / 2, 1068);
        ctx.fillText("our exclusive 5BHK residences.", W / 2, 1112);

        // Selected Floor Pill Text
        const activeFloorBtn = floors ? qs("[aria-pressed=true]", floors) : null;
        ctx.fillStyle = "#ecd7a6";
        ctx.font = "500 26px Marcellus, Georgia, serif";
        ctx.fillText(
          activeFloorBtn
            ? `PREFERRED LEVEL  ·  FLOOR ${activeFloorBtn.textContent} OF 20`
            : "A 20-FLOOR ARCHITECTURAL TOWER",
          W / 2,
          1194
        );

        // Footer imprint
        ctx.fillStyle = "rgba(207, 174, 114, 0.72)";
        ctx.font = "400 20px Manrope, sans-serif";
        ctx.fillText(`${brandName().toUpperCase()}  ·  ARTIST’S IMPRESSION`, W / 2, 1272);

        try {
          lastCardDataUrl = c.toDataURL("image/jpeg", 0.92);
          cardImg.src = lastCardDataUrl;
          cardImg.hidden = false;
          if (cardPlaceholder) cardPlaceholder.hidden = true;
          if (downloadBtn) downloadBtn.hidden = false;
          if (hint) hint.textContent = "Your bespoke invitation is ready. Download or right-click to save.";
          toast("Invitation created");
        } catch {
          if (hint) hint.textContent = "The invitation card can be exported once hosted on a web server.";
        }
      };
      img.onerror = () => {
        if (hint) hint.textContent = "Unable to load architectural artwork for the card.";
      };
      img.src = resolveAsset("assets/1.jpg");
    });

    if (downloadBtn) {
      downloadBtn.addEventListener("click", () => {
        if (!lastCardDataUrl) return;
        const a = document.createElement("a");
        const safeName = (whoInput.value.trim() || "guest").replace(/[^a-z0-9]+/gi, "-").toLowerCase();
        a.href = lastCardDataUrl;
        a.download = `private-invitation-${safeName}.jpg`;
        document.body.appendChild(a);
        a.click();
        a.remove();
      });
    }
  }

  // ---- 6. Gallery & Lightbox Modal (#gal + #box) ----
  const gal = qs("#gal");
  const box = qs("#box");
  const bv = box ? qs("video", box) : null;
  const boxCaption = qs("#box-caption");

  const galleryItems = [
    { img: "assets/1.jpg", video: "assets/1.mp4", label: "Balcony to Living Room" },
    { img: "assets/2.jpg", video: "assets/2.mp4", label: "Living Room to Kitchen" },
    { img: "assets/3.jpg", video: "assets/3.mp4", label: "Kitchen to Bedroom" },
    { img: "assets/4.jpg", video: "assets/4.mp4", label: "Bedroom to Bathroom" }
  ];

  if (gal && box && bv) {
    galleryItems.forEach((item) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "reveal";
      btn.innerHTML = `
        <img src="${resolveAsset(item.img)}" alt="${item.label}" loading="lazy" decoding="async">
        <div class="gal-cap">
          <span>${item.label}</span>
          <i class="gal-play" aria-hidden="true">▶</i>
        </div>
      `;
      btn.addEventListener("click", () => {
        bv.src = resolveAsset(item.video);
        if (boxCaption) boxCaption.textContent = item.label;
        box.showModal();
        bv.play().catch(() => {});
      });
      gal.appendChild(btn);
    });
    initReveals(gal);

    const closeBtn = qs("button", box);
    if (closeBtn) closeBtn.addEventListener("click", () => box.close());
    box.addEventListener("click", (e) => {
      if (e.target === box) box.close();
    });
    box.addEventListener("close", () => {
      bv.pause();
      bv.removeAttribute("src");
      bv.load();
    });
  }

  // ---- 7. Dynamic Portfolio Showcase (from centralized Backend/data.js) ----
  const portfolioGrid = qs("#portfolio-grid");
  const footerProjectLinks = qs("#footer-project-links");
  const renderFooterProjectLinks = (list) => {
    if (!footerProjectLinks) return;
    footerProjectLinks.innerHTML =
      `<li><a href="${esc(projectsHomeUrl())}">All Projects</a></li>` +
      list.map((p) => `<li><a href="${esc(projectUrl(p.slug))}">${esc(p.name)}</a></li>`).join("");
  };

  if (window.Backend) {
    window.Backend.getProjects({ includeDrafts: false })
      .then((projects) => {
        renderFooterProjectLinks(projects);
        if (!portfolioGrid) return;
        if (!projects.length) {
          portfolioGrid.innerHTML = `<p style="color:var(--ink-muted)">New residences coming soon.</p>`;
          return;
        }
        portfolioGrid.innerHTML = projects.slice(0, 3).map(renderProjectCard).join("");
        initReveals(portfolioGrid);
      })
      .catch(() => {
        const seed = window.SEED_PROJECTS || [];
        renderFooterProjectLinks(seed);
        if (!portfolioGrid) return;
        portfolioGrid.innerHTML = seed.slice(0, 3).map(renderProjectCard).join("");
        initReveals(portfolioGrid);
      });
  }

  // ---- 8. Enquiry Form & Live Settings (#form, #wa) ----
  const form = qs("#form");
  const status = qs("#status");
  const waLink = qs("#wa");

  if (window.Backend) {
    window.Backend.getSettings().then((settings) => {
      applyBrand(settings);
      const waDigits = String(settings.whatsapp || "").replace(/[^\d]/g, "");
      if (waLink && waDigits) {
        waLink.href = "https://wa.me/" + waDigits;
      } else if (waLink) {
        waLink.addEventListener("click", (e) => {
          e.preventDefault();
          if (status) status.textContent = "WhatsApp number is not configured yet. Add it in Admin Dashboard → Settings.";
        });
      }
      const contactEmailEl = qs("#contact-email-val");
      const contactPhoneEl = qs("#contact-phone-val");
      const contactAddrEl = qs("#contact-address-val");
      if (contactEmailEl) contactEmailEl.textContent = settings.contactEmail || "Configured via Admin Dashboard";
      if (contactPhoneEl) contactPhoneEl.textContent = settings.contactPhone || "Callback requested via form below";
      if (contactAddrEl) contactAddrEl.textContent = settings.officeAddress || "Private Viewing Gallery — By Appointment Only";
    }).catch(() => {});
  }

  if (form) {
    const submitBtn = qs('button[type="submit"]', form);
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (!status) return;
      status.textContent = "Submitting your private request…";
      if (submitBtn) submitBtn.disabled = true;
      const fd = new FormData(form);
      const data = Object.fromEntries(fd.entries());
      data.projectSlug = "luxury-residences";
      data.projectName = "5BHK Residences";
      data.floor = selectedFloor;

      try {
        const res = await window.Backend.submitInquiry(data);
        form.reset();
        if (selectedFloor && msgInput) {
          msgInput.value = `I would like to know about a 5BHK residence on floor ${selectedFloor}.`;
        }
        if (res.savedRemote) {
          status.textContent = "Thank you. Your private consultation request has been received.";
        } else {
          status.textContent = "Saved to your workspace enquiries (viewable in /admin). Connect Supabase or a form endpoint for live delivery.";
        }
        toast("Enquiry submitted");
      } catch (err) {
        status.textContent = "Your request could not be sent. Please verify your details and try again.";
      } finally {
        if (submitBtn) submitBtn.disabled = false;
      }
    });
  }

  // ---- 9. Concierge Chat Widget (#askme, #chat) ----
  const chat = qs("#chat");
  const askMe = qs("#askme");
  const chatClose = qs("#chat-close");
  const log = qs("#log");
  const chips = qs("#chips");
  const askForm = qs("#askform");
  const qInput = qs("#q");

  const setChatOpen = (open) => {
    if (!chat || !askMe) return;
    chat.classList.toggle("open", open);
    askMe.setAttribute("aria-expanded", String(open));
    askMe.textContent = open ? "Close chat" : "Ask a question";
    if (open && qInput) qInput.focus();
  };
  window.openConciergeChat = () => setChatOpen(true);

  if (askMe && chat) {
    askMe.addEventListener("click", () => setChatOpen(!chat.classList.contains("open")));
  }
  if (chatClose) {
    chatClose.addEventListener("click", () => setChatOpen(false));
  }
  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && chat && chat.classList.contains("open")) {
      setChatOpen(false);
      if (askMe) askMe.focus({ preventScroll: true });
    }
  });

  const later = "I don’t have confirmed details on that yet. Please submit an enquiry and our advisory team will share full documentation.";
  const faq = [
    [/furnitur|sofa|import|brand|italy|made|material|marble|wood/, "Take the walkthrough and I’ll highlight the finishes in each space. Specific brands and material origins are confirmed directly by our sales advisory team."],
    [/price|cost|rate|lakh|crore|emi|loan|pay/, "Pricing and payment schedules are shared privately on request. Please submit an enquiry for the current sheet."],
    [/floor ?plan|layout|size|area|sq|carpet|dimension/, "Official floor plan drawings and carpet areas are confirmed upon enquiry. You can preview representative layouts in the Projects section."],
    [/floor|storey|level|tower/, "The flagship tower features 20 residential floors. Select any floor in “Choose your floor” and I will pre-fill your enquiry."],
    [/bhk|bed|room|apartment|flat|residence/, "The flagship residences are exclusive 5BHK layouts featuring a sky balcony, curved living and dining room, island kitchen, corner bedroom, and spa bathroom."],
    [/kitchen/, "The kitchen features a marble-finish waterfall island, bar seating, and illuminated timber shelving."],
    [/bath|wash/, "The primary bathroom showcases a freestanding soaking tub, frameless glass rain shower, and dual marble vanity."],
    [/visit|book|consult|see|meet/, "Complete the enquiry form at the bottom of the page with your preferred visit date to arrange a private viewing."],
    [/project|portfolio|villa|skyline|other/, "Explore our full multi-project collection — including 5BHK Residences, Skyline Tower, and Premium Villas — under Projects."],
    [/amenit|gym|pool|park|security|lobby|location|where|address|possession|ready|rera/, later]
  ];

  const answer = (text) => {
    const activeFloor = floors ? qs("[aria-pressed=true]", floors) : null;
    const match = text.match(/(?:floor\D{0,3})(\d+)|(\d+)(?:st|nd|rd|th) floor/);
    if (match) {
      const n = Number(match[1] || match[2]);
      if (n < 1 || n > 20) return "The tower has 20 floors — please select a floor between 1 and 20.";
      if (floors && floors.children[n - 1]) floors.children[n - 1].click();
      return `I’ve selected floor ${n} for your enquiry. Floor-specific availability and pricing are confirmed by our advisory team.`;
    }
    if (/this floor|selected/.test(text) && activeFloor) {
      return `You have selected floor ${activeFloor.textContent}. Send an enquiry to confirm availability.`;
    }
    return (faq.find(([rx]) => rx.test(text)) || [null, later])[1];
  };

  const pushMsg = (text, me = false) => {
    if (!log) return;
    const p = document.createElement("p");
    p.textContent = text;
    if (me) p.className = "me";
    log.appendChild(p);
    log.scrollTop = log.scrollHeight;
  };

  const ask = (text) => {
    pushMsg(text, true);
    pushMsg(answer(text.toLowerCase()), false);
  };

  if (askForm && qInput) {
    askForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const t = qInput.value.trim();
      if (t) {
        ask(t);
        qInput.value = "";
      }
    });
  }

  if (chips) {
    ["How many floors?", "What rooms are there?", "Other projects?", "How do I visit?"].forEach((prompt) => {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = prompt;
      b.addEventListener("click", () => ask(prompt));
      chips.appendChild(b);
    });
  }
})();
