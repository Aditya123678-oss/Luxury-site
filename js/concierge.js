/* ==========================================================================
   3D Concierge Character (Three.js r128) & Web Speech API Narration
   Preserves exact existing character geometry, animation, voice selection,
   drag behavior, and walkthrough commentary — hardened with:
   - Responsive resize handling
   - WebGL context loss / restoration handling
   - Visibility-aware pause (zero hidden-tab GPU drain)
   - Single MutationObserver (no duplicate observers or layout reflows)
   - Full geometry/material/listener cleanup on close
   - IntersectionObserver-based section walking (no 250ms polling thrash)
   ========================================================================== */

(() => {
  if (!window.THREE) return;

  const box = document.getElementById("guide");
  const say = document.getElementById("say");
  const bye = document.getElementById("bye");
  const voiceBtn = document.getElementById("voice");
  const tipBtn = document.getElementById("tip-btn");
  if (!box || !say) return;

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: "low-power" });
  } catch {
    return;
  }

  box.hidden = false;

  const getSize = () => {
    const mobile = window.innerWidth < 700;
    const w = mobile ? 110 : 150;
    return { w, h: Math.round(w * 1.45), mobile };
  };

  let dims = getSize();
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, dims.mobile ? 1 : 1.5));
  renderer.setSize(dims.w, dims.h);
  box.appendChild(renderer.domElement);
  renderer.domElement.setAttribute("aria-label", "Ask the concierge");
  renderer.domElement.setAttribute("role", "button");

  // Scene & Camera (exact preserved setup)
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, dims.w / dims.h, 0.1, 50);
  camera.position.set(0, 0.2, 8.4);

  scene.add(new THREE.HemisphereLight(0xffffff, 0x554433, 0.9));
  const dirLight = new THREE.DirectionalLight(0xfff2dd, 0.8);
  dirLight.position.set(2, 3, 4);
  scene.add(dirLight);

  // Track resources for proper disposal on close
  const geometries = [];
  const materials = [];
  const makeMat = (c, m = 0.1, r = 0.5) => {
    const mat = new THREE.MeshStandardMaterial({ color: c, metalness: m, roughness: r });
    materials.push(mat);
    return mat;
  };
  const trackGeo = (g) => {
    geometries.push(g);
    return g;
  };

  const suit = makeMat(0x3f6f63);
  const skin = makeMat(0xe2b08c, 0, 0.65);
  const gold = makeMat(0xc8ad7f, 0.7, 0.3);
  const dark = makeMat(0x2a1a12);
  const white = makeMat(0xf3efe6);
  const blush = makeMat(0xe58b80, 0, 0.9);
  const lip = makeMat(0xc4505f);
  const shadowMat = new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: 0.22 });
  materials.push(shadowMat);

  const add = (g, m, x, y, z, parent) => {
    const mesh = new THREE.Mesh(trackGeo(g), m);
    mesh.position.set(x, y, z);
    (parent || scene).add(mesh);
    return mesh;
  };
  const ball = (r) => new THREE.SphereGeometry(r, 28, 22);
  const tube = (a, b, l) => new THREE.CylinderGeometry(a, b, l, 28);

  // Exact preserved character anatomy
  add(tube(0.42, 0.78, 1.55), suit, 0, -0.65, 0);
  add(ball(0.43), suit, 0, 0.1, 0).scale.set(1.15, 0.7, 0.85);
  add(new THREE.ConeGeometry(0.2, 0.55, 3), white, 0, 0.02, 0.36).rotation.x = Math.PI;
  [-0.11, 0.11].forEach((x) => {
    add(new THREE.ConeGeometry(0.09, 0.16, 16), gold, x, 0.27, 0.45).rotation.z = x < 0 ? -1.57 : 1.57;
  });
  [-0.25, -0.55, -0.85].forEach((y, i) => add(ball(0.04), gold, 0, y, 0.5 + i * 0.08));
  [-0.25, 0.25].forEach((x) => {
    add(tube(0.14, 0.13, 0.5), dark, x, -1.65, 0);
    add(ball(0.18), dark, x, -1.9, 0.1).scale.set(1, 0.55, 1.4);
  });

  const head = new THREE.Group();
  head.position.y = 1.0;
  head.scale.setScalar(1.12);
  scene.add(head);

  add(ball(0.6), skin, 0, 0, 0, head);
  add(new THREE.SphereGeometry(0.63, 28, 22, 0, 6.3, 0, 1.25), dark, 0, 0.02, -0.03, head).rotation.x = -0.3;

  const eyes = [-0.2, 0.2].map((x) => {
    const e = add(ball(0.085), dark, x, 0, 0.56, head);
    e.scale.set(1, 1.25, 1);
    add(ball(0.026), white, 0.028, 0.035, 0.072, e);
    return e;
  });
  eyes.forEach((e, i) => {
    add(new THREE.BoxGeometry(0.09, 0.022, 0.02), dark, i ? 0.075 : -0.075, 0.06, 0.03, e).rotation.z = i ? 0.6 : -0.6;
  });

  const mouth = add(new THREE.TorusGeometry(0.13, 0.028, 8, 24, Math.PI), lip, 0, -0.18, 0.555, head);
  mouth.rotation.z = Math.PI;

  [-0.33, 0.33].forEach((x) => add(ball(0.09), blush, x, -0.13, 0.47, head).scale.set(1, 0.6, 0.35));
  add(ball(0.66), dark, 0, -0.02, -0.22, head).scale.set(1.08, 1.12, 0.85);
  [-0.57, 0.57].forEach((x) => add(ball(0.24), dark, x, -0.42, -0.08, head).scale.set(0.75, 2.3, 0.8));
  [
    [-0.32, 0.43, 0.36, 0.23],
    [-0.06, 0.5, 0.39, 0.25],
    [0.23, 0.47, 0.38, 0.22],
    [0.42, 0.33, 0.27, 0.17]
  ].forEach(([x, y, z, s]) => add(ball(s), dark, x, y, z, head).scale.set(1.2, 0.62, 0.8));

  add(ball(0.09), gold, 0.47, 0.34, 0.34, head);
  [-0.57, 0.57].forEach((x) => add(ball(0.045), gold, x, -0.2, 0.22, head));

  const shadow = add(new THREE.CircleGeometry(0.85, 36), shadowMat, 0, -2, 0);
  shadow.rotation.x = -1.45;
  add(tube(0.5, 0.82, 0.6), suit, 0, -1.12, 0);

  const createArm = (s) => {
    const g = new THREE.Group();
    g.position.set(s * 0.52, 0.1, 0);
    scene.add(g);
    add(tube(0.13, 0.11, 0.9), suit, 0, -0.45, 0, g);
    add(ball(0.14), white, 0, -0.97, 0, g);
    g.rotation.z = s * 0.25;
    return g;
  };
  createArm(-1);
  const wave = createArm(1);

  // State
  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let disposed = false;
  let contextLost = false;
  let px = 0, py = 0, T = 0, lastFrame = 0;
  let talkUntil = 0, waveUntil = 3, lastSaid = say.textContent || "";
  let xPos = 0, yPos = 0, userMoved = false, areaKey = "", walkTimer = 0;
  let dragStart = null, moved = false;
  let voiceOn = false;
  let tipIndex = 0;

  const tips = [
    ["Play a hands-free walkthrough of the flagship tower.", "#tour"],
    ["Pick the floor you prefer, from 1 to 20.", "#floors"],
    ["Drag across any room to inspect details up close.", "#lens"],
    ["Enter your name to craft a private invitation.", "#who"],
    ["Ready to visit? Book a private consultation.", "#contact"]
  ];

  // Position & Walk helpers
  const place = (nx, ny) => {
    xPos = nx;
    yPos = ny;
    box.style.transform = `translate3d(${xPos}px, ${yPos}px, 0)`;
  };

  const walk = (nx, ny) => {
    if (userMoved || still || (nx === xPos && ny === yPos)) return;
    box.classList.add("walk");
    place(nx, ny);
    clearTimeout(walkTimer);
    walkTimer = setTimeout(() => box.classList.remove("walk"), 1500);
  };

  // Web Speech API Narration (graceful fallback if unsupported)
  const hasSpeech = "speechSynthesis" in window && "SpeechSynthesisUtterance" in window;
  const speakCurrent = () => {
    if (!hasSpeech) return;
    try { window.speechSynthesis.cancel(); } catch {}
    if (!voiceOn || disposed || !box.isConnected) return;
    try {
      const utter = new SpeechSynthesisUtterance(say.textContent || "");
      const voices = window.speechSynthesis.getVoices().filter((v) => v.lang && v.lang.startsWith("en"));
      const softRx = /heera|neerja|samantha|zira|aria|jenny|female|veena/i;
      utter.voice =
        voices.find((v) => softRx.test(v.name) && v.lang === "en-IN") ||
        voices.find((v) => softRx.test(v.name)) ||
        null;
      utter.lang = utter.voice ? utter.voice.lang : "en-IN";
      utter.pitch = 1.25;
      utter.rate = 0.94;
      window.speechSynthesis.speak(utter);
    } catch {}
  };

  if (voiceBtn) {
    if (!hasSpeech) {
      voiceBtn.textContent = "No voice";
      voiceBtn.disabled = true;
      voiceBtn.title = "Speech synthesis is not supported in this browser.";
    } else {
      voiceBtn.setAttribute("aria-pressed", "false");
      voiceBtn.addEventListener("click", () => {
        voiceOn = !voiceOn;
        voiceBtn.textContent = voiceOn ? "Voice on" : "Voice off";
        voiceBtn.setAttribute("aria-pressed", String(voiceOn));
        speakCurrent();
      });
    }
  }

  // Single MutationObserver drives speech + animation pop (no duplicate observer!)
  const sayObserver = new MutationObserver(() => {
    const line = say.textContent || "";
    if (line === lastSaid) return;
    lastSaid = line;
    talkUntil = T + 2.6;
    waveUntil = T + 1.2;
    say.classList.remove("pop");
    requestAnimationFrame(() => say.classList.add("pop"));
    speakCurrent();
  });
  sayObserver.observe(say, { childList: true, characterData: true, subtree: true });

  // Guided tip button (restores original tip feature alongside chat!)
  if (tipBtn) {
    tipBtn.addEventListener("click", () => {
      const [text, sel] = tips[tipIndex++ % tips.length];
      say.textContent = text;
      const target = document.querySelector(sel);
      if (target) target.scrollIntoView({ behavior: still ? "auto" : "smooth", block: "center" });
      waveUntil = T + 2.5;
    });
  }

  // Canvas tap opens chat cleanly (only if not dragged)
  const onCanvasClick = () => {
    if (moved) return;
    if (typeof window.openConciergeChat === "function") {
      window.openConciergeChat();
    } else if (tipBtn) {
      tipBtn.click();
    }
  };
  renderer.domElement.addEventListener("click", onCanvasClick);

  // Pointer drag repositioning
  const onPointerDown = (e) => {
    if (e.target.tagName !== "CANVAS") return;
    dragStart = { px: e.clientX, py: e.clientY, x: xPos, y: yPos };
    moved = false;
    try { e.target.setPointerCapture(e.pointerId); } catch {}
  };
  const onPointerMove = (e) => {
    px = e.clientX / window.innerWidth - 0.5;
    py = e.clientY / window.innerHeight - 0.5;
    if (!dragStart) return;
    const dx = e.clientX - dragStart.px;
    const dy = e.clientY - dragStart.py;
    if (!moved && Math.hypot(dx, dy) < 8) return;
    moved = true;
    userMoved = true;
    box.classList.add("drag");
    const w = box.offsetWidth;
    const h = box.offsetHeight;
    place(
      Math.min(0, Math.max(dragStart.x + dx, w + 16 - window.innerWidth)),
      Math.min(0, Math.max(dragStart.y + dy, h + 90 - window.innerHeight))
    );
  };
  const onPointerUp = () => {
    dragStart = null;
    box.classList.remove("drag");
  };
  const onClickCapture = (e) => {
    if (moved) {
      e.stopPropagation();
      moved = false;
    }
  };

  box.addEventListener("pointerdown", onPointerDown);
  window.addEventListener("pointermove", onPointerMove, { passive: true });
  window.addEventListener("pointerup", onPointerUp, { passive: true });
  window.addEventListener("pointercancel", onPointerUp, { passive: true });
  box.addEventListener("click", onClickCapture, true);

  // Responsive Resize Handler
  let resizeTimer = 0;
  const onResize = () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      if (disposed || contextLost) return;
      dims = getSize();
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, dims.mobile ? 1 : 1.5));
      renderer.setSize(dims.w, dims.h);
      camera.aspect = dims.w / dims.h;
      camera.updateProjectionMatrix();
    }, 150);
  };
  window.addEventListener("resize", onResize, { passive: true });

  // WebGL Context Loss & Restoration
  const onContextLost = (e) => {
    e.preventDefault();
    contextLost = true;
    renderer.setAnimationLoop(null);
  };
  const onContextRestored = () => {
    contextLost = false;
    if (!disposed && !document.hidden) startLoop();
  };
  renderer.domElement.addEventListener("webglcontextlost", onContextLost, false);
  renderer.domElement.addEventListener("webglcontextrestored", onContextRestored, false);

  // Section-guided walking & commentary via IntersectionObserver (replaces 250ms polling)
  const origins = (window.SITE_CONFIG && window.SITE_CONFIG.conciergeOrigins) || [];
  const spots = [
    [0.55, "Hi! This is our sky balcony, with cushioned chairs, small tables, and green planters."],
    [0.8, "Here is our living room, with a curved cream sofa and a round coffee table."],
    [1.1, "Behind it is the dining area, with a long table, upholstered chairs, and statement lighting."],
    [1.55, "Notice the warm ceiling lights and the glass partition leading towards the kitchen."],
    [2.4, "Our kitchen has a marble-finish island, bar stools, and illuminated timber shelves."],
    [3.0, "These glazed doors lead into the corner bedroom."],
    [3.45, "The bedroom features an upholstered bed, bench, study desk, and soft armchair."],
    [9.0, "The bathroom offers a freestanding tub, glass shower, and marble-finish vanity."]
  ].map(([end, line], idx) => [end, origins[idx] ? `${line} ${origins[idx]}` : line]);

  const sectionSteps = new Map([
    ["#hero", "Welcome. Scroll down to explore the tower, residences, and private portfolio."],
    ["#tour", "Step 1: scroll to walk from the sky balcony to the spa bathroom."],
    ["#floors", "Step 2: tap any floor you like, from 1 to 20."],
    ["#lens", "Step 3: hover or drag across the room to inspect details closely."],
    ["#who", "Step 4: enter your name to generate a bespoke invitation card."],
    ["#gal", "Step 5: tap any vignette to play its HD walkthrough film."],
    ["#form", "Final step: send your details to arrange a private viewing."]
  ]);

  let sectionIO = null;
  if ("IntersectionObserver" in window) {
    sectionIO = new IntersectionObserver(
      (entries) => {
        if (disposed || dragStart) return;
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          const id = "#" + entry.target.id;
          const msg = sectionSteps.get(id);
          if (msg && !document.body.classList.contains("touring")) {
            say.textContent = msg;
            const far = box.offsetWidth + 24 - window.innerWidth;
            const idx = [...sectionSteps.keys()].indexOf(id);
            const key = "s" + idx;
            if (key !== areaKey) {
              areaKey = key;
              if (idx > 0 && idx % 2 === 1 && window.innerWidth >= 760) walk(far, -60);
              else walk(0, 0);
            }
          }
        });
      },
      { rootMargin: "-42% 0px -42% 0px" }
    );
    sectionSteps.forEach((_, sel) => {
      const el = document.querySelector(sel);
      if (el) sectionIO.observe(el);
    });
  }

  // Lightweight tour commentary check (only runs on active frame when touring!)
  const updateTourCommentary = () => {
    if (!document.body.classList.contains("touring") || dragStart) return;
    const pos = window.TOUR_STATE ? window.TOUR_STATE.pos : 0;
    const idx = spots.findIndex(([end]) => pos < end);
    if (idx < 0) return;
    const key = "t" + idx;
    if (key !== areaKey) {
      areaKey = key;
      say.textContent = spots[idx][1];
      const far = box.offsetWidth + 24 - window.innerWidth;
      walk(window.innerWidth < 700 || !(idx % 2) ? 0 : far * 0.65, window.innerWidth < 700 ? -36 : -170);
    }
  };

  // Visibility-aware Animation Loop
  const renderFrame = (ms) => {
    if (disposed || contextLost) return;
    const minInterval = dims.mobile ? 50 : 32;
    if (ms - lastFrame < minInterval) return;
    lastFrame = ms;
    T = ms / 1000;

    if (!still) {
      head.rotation.y += ((px - 0.3) * 0.72 - head.rotation.y) * 0.08;
      head.rotation.x += (py * 0.38 - head.rotation.x) * 0.08;
      scene.position.y = Math.sin(T * 2) * 0.03;
      const blink = T % 4.2 < 0.12 ? 0.12 : 1.25;
      eyes.forEach((e) => { e.scale.y = blink; });
      const targetWave = T < waveUntil ? 2.5 + Math.sin(T * 9) * 0.3 : 0.25;
      wave.rotation.z += (targetWave - wave.rotation.z) * 0.12;
      mouth.scale.y = T < talkUntil ? 1 + Math.abs(Math.sin(T * 11)) * 0.9 : 1;
      head.rotation.z = T < talkUntil ? Math.sin(T * 3) * 0.05 : 0;
    }

    updateTourCommentary();
    renderer.render(scene, camera);
  };

  const startLoop = () => {
    if (!disposed && !contextLost) renderer.setAnimationLoop(renderFrame);
  };

  const onVisibility = () => {
    if (document.hidden) renderer.setAnimationLoop(null);
    else startLoop();
  };
  document.addEventListener("visibilitychange", onVisibility);

  // Initial welcome
  say.textContent = "Welcome. I’m your concierge. Tap me anytime to ask a question.";
  if (!document.hidden) startLoop();

  // Full cleanup on close (#bye)
  const disposeAll = () => {
    if (disposed) return;
    disposed = true;
    renderer.setAnimationLoop(null);
    clearTimeout(walkTimer);
    clearTimeout(resizeTimer);
    sayObserver.disconnect();
    if (sectionIO) sectionIO.disconnect();
    if (hasSpeech) {
      try { window.speechSynthesis.cancel(); } catch {}
    }
    window.removeEventListener("pointermove", onPointerMove);
    window.removeEventListener("pointerup", onPointerUp);
    window.removeEventListener("pointercancel", onPointerUp);
    window.removeEventListener("resize", onResize);
    document.removeEventListener("visibilitychange", onVisibility);
    renderer.domElement.removeEventListener("click", onCanvasClick);
    renderer.domElement.removeEventListener("webglcontextlost", onContextLost);
    renderer.domElement.removeEventListener("webglcontextrestored", onContextRestored);

    geometries.forEach((g) => g.dispose && g.dispose());
    materials.forEach((m) => m.dispose && m.dispose());
    renderer.dispose();
    box.remove();
  };

  if (bye) bye.addEventListener("click", disposeAll);
})();
