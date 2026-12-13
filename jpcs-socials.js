/* =========================================================
   PLATFORM METADATA (POSTS LOAD FROM data/socials.json)
   ========================================================= */
const PLATFORM_META = {
  facebook: {
    description:
      "Swipe left or right to browse our latest announcements and highlights. Click the center box to open the original post.",
    profileUrl: "https://www.facebook.com/JPCSDLSAU",
  },
  instagram: {
    description:
      "Swipe through behind-the-scenes posts and reels. Click the center box to open the original post.",
    profileUrl: "https://www.instagram.com/jpcs.dlsau/",
  },
  tiktok: {
    description:
      "Swipe to explore short-form trends and recaps. Click the center box to watch the original clip.",
    profileUrl: "https://www.tiktok.com/@jpcsdlsau",
  },
};

/* =========================================================
   1. ASCII SPIDER ("BUG IN THE CODE") BACKGROUND
   ========================================================= */
function initSpiderBackground() {
  const canvas = document.getElementById("bugs-bg");
  if (!canvas) return;

  const ctx = canvas.getContext("2d");
  const GRID = 12;
  const CELL = 8;
  const LETTERS = ["E", "A", "R", "T", "H"];
  const LEG_SPECS = [
    { bx: 2.0, by: 1.0, kx: 4.5, ky: 3.4, fx: 6.4, fy: 2.2, phase: 0 },
    { bx: 1.2, by: 1.3, kx: 2.6, ky: 4.8, fx: 4.2, fy: 5.8, phase: Math.PI },
    { bx: 0.2, by: 1.4, kx: -0.6, ky: 5.0, fx: -2.2, fy: 6.0, phase: 0 },
    { bx: -0.8, by: 1.2, kx: -3.5, ky: 4.4, fx: -6.0, fy: 4.6, phase: Math.PI },
  ];

  const mouse = { x: -999, y: -999 };
  const spider = {
    x: window.innerWidth * 0.28,
    y: window.innerHeight * 0.25,
    angle: 0.4,
    speed: 0.7,
    turnBias: 0.004,
  };

  function resize() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
  }

  function drawGrid() {
    ctx.strokeStyle = "rgba(0, 0, 0, 0.045)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 0; x <= canvas.width; x += GRID) {
      ctx.moveTo(x + 0.5, 0);
      ctx.lineTo(x + 0.5, canvas.height);
    }
    for (let y = 0; y <= canvas.height; y += GRID) {
      ctx.moveTo(0, y + 0.5);
      ctx.lineTo(canvas.width, y + 0.5);
    }
    ctx.stroke();
  }

  function updateSpider(time) {
    spider.angle +=
      Math.sin(time * 0.0009) * 0.012 + Math.cos(time * 0.0004) * spider.turnBias;

    const dx = spider.x - mouse.x;
    const dy = spider.y - mouse.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 140 && dist > 1) {
      spider.angle += Math.sin(Math.atan2(dy, dx) - spider.angle) * 0.1;
    }

    spider.x += Math.cos(spider.angle) * spider.speed;
    spider.y += Math.sin(spider.angle) * spider.speed;

    const pad = 90;
    if (spider.x < -pad) spider.x = canvas.width + pad;
    if (spider.x > canvas.width + pad) spider.x = -pad;
    if (spider.y < -pad) spider.y = canvas.height + pad;
    if (spider.y > canvas.height + pad) spider.y = -pad;
  }

  function addSegment(cellMap, ax, ay, bx, by, cos, sin, timeStep, seed) {
    const steps = Math.ceil(Math.hypot(bx - ax, by - ay) * 1.4);
    for (let s = 0; s <= steps; s++) {
      const t = s / Math.max(1, steps);
      const lx = ax + (bx - ax) * t;
      const ly = ay + (by - ay) * t;
      const gx = Math.round((spider.x + (lx * cos - ly * sin) * CELL) / CELL);
      const gy = Math.round((spider.y + (lx * sin + ly * cos) * CELL) / CELL);
      const key = `${gx},${gy}`;

      if (!cellMap.has(key)) {
        const ch = LETTERS[Math.abs(gx * 3 + gy * 5 + seed + timeStep) % LETTERS.length];
        cellMap.set(key, { gx, gy, ch, isGreen: ch === "A" });
      }
    }
  }

  function buildSpiderCells(time) {
    const cos = Math.cos(spider.angle);
    const sin = Math.sin(spider.angle);
    const timeStep = Math.floor(time / 550);
    const cellMap = new Map();

    for (let lx = -5; lx <= 3; lx++) {
      for (let ly = -3; ly <= 3; ly++) {
        const inAbdomen = ((lx + 2.4) ** 2) / 6.2 + (ly ** 2) / 4.8 <= 1;
        const inHead = ((lx - 1.3) ** 2) / 2.6 + (ly ** 2) / 2.4 <= 1;
        if (!inAbdomen && !inHead) continue;

        const gx = Math.round((spider.x + (lx * cos - ly * sin) * CELL) / CELL);
        const gy = Math.round((spider.y + (lx * sin + ly * cos) * CELL) / CELL);
        const ch = LETTERS[Math.abs(gx * 7 + gy * 3 + timeStep) % LETTERS.length];
        cellMap.set(`${gx},${gy}`, { gx, gy, ch, isGreen: ch === "A" });
      }
    }

    LEG_SPECS.forEach((leg, idx) => {
      const swingR = Math.sin(time * 0.011 + leg.phase) * 0.85;
      const swingL = Math.sin(time * 0.011 + leg.phase + Math.PI) * 0.85;

      addSegment(cellMap, leg.bx, leg.by, leg.kx + swingR * 0.5, leg.ky, cos, sin, timeStep, idx + 1);
      addSegment(cellMap, leg.kx + swingR * 0.5, leg.ky, leg.fx + swingR, leg.fy, cos, sin, timeStep, idx + 2);
      addSegment(cellMap, leg.bx, -leg.by, leg.kx + swingL * 0.5, -leg.ky, cos, sin, timeStep, idx + 11);
      addSegment(cellMap, leg.kx + swingL * 0.5, -leg.ky, leg.fx + swingL, -leg.fy, cos, sin, timeStep, idx + 12);
    });

    return cellMap;
  }

  function render(time) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    drawGrid();
    updateSpider(time);

    ctx.font = "bold 8px 'Courier New', monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    buildSpiderCells(time).forEach(({ gx, gy, ch, isGreen }) => {
      const px = gx * CELL;
      const py = gy * CELL;
      if (px < -CELL || py < -CELL || px > canvas.width + CELL || py > canvas.height + CELL) return;

      if (isGreen) {
        ctx.fillStyle = "#2f9e44";
        ctx.fillRect(px, py, CELL, CELL);
      }
      ctx.fillStyle = "#111111";
      ctx.fillText(ch, px + CELL / 2, py + CELL / 2 + 0.5);
    });

    requestAnimationFrame(render);
  }

  resize();
  window.addEventListener("resize", resize);
  window.addEventListener("pointermove", (e) => {
    mouse.x = e.clientX;
    mouse.y = e.clientY;
  });
  requestAnimationFrame(render);
}

/* =========================================================
   2. INTERACTIVE CURSOR-REACTIVE TITLE
   ========================================================= */
function initInteractiveTitle() {
  const title = document.getElementById("interactive-title");
  if (!title) return;

  title.querySelectorAll(".title-line").forEach((line) => {
    line.innerHTML = [...line.textContent]
      .map((ch) => `<span class="hover-char">${ch === " " ? "&nbsp;" : ch}</span>`)
      .join("");
  });

  const chars = Array.from(title.querySelectorAll(".hover-char"));

  chars.forEach((char, idx) => {
    char.addEventListener("mouseenter", () => {
      const tilt = (idx % 2 === 0 ? -1 : 1) * 9;
      char.classList.add("is-bouncing");
      char.style.transform = `translateY(-12px) rotate(${tilt}deg) scale(1.12)`;
      if (chars[idx - 1]) chars[idx - 1].style.transform = "translateY(-5px) scale(1.04)";
      if (chars[idx + 1]) chars[idx + 1].style.transform = "translateY(-5px) scale(1.04)";
    });

    char.addEventListener("mouseleave", () => {
      char.classList.remove("is-bouncing");
      char.style.transform = "";
      if (chars[idx - 1]) chars[idx - 1].style.transform = "";
      if (chars[idx + 1]) chars[idx + 1].style.transform = "";
    });
  });
}

/* =========================================================
   3. HELPERS (MEDIA MARKUP + DOUBLE-CLICK COUNTER JUMP)
   ========================================================= */
function formatCounterText(activeIndex, total) {
  const curr = total ? String(activeIndex + 1).padStart(2, "0") : "00";
  const tot = String(total).padStart(2, "0");
  return `${curr} / ${tot}`;
}

function buildMediaHTML(post, eager) {
  const loadAttr = eager ? 'loading="eager" fetchpriority="high"' : 'loading="lazy"';

  if (Array.isArray(post.images) && post.images.length > 1) {
    const tiles = post.images
      .map((src, i) => {
        const badge =
          i === post.images.length - 1 && post.extraCount
            ? `<div class="collage-more">+${post.extraCount}</div>`
            : "";
        return `<div class="collage-tile"><img src="${src}" alt="${post.title || ""}" ${loadAttr} decoding="async" draggable="false" />${badge}</div>`;
      })
      .join("");
    return `<div class="collage-grid count-${post.images.length}">${tiles}</div>`;
  }

  const playIcon = post.isVideo ? '<div class="video-play" aria-hidden="true"></div>' : "";
  return `<img src="${post.image}" alt="${post.title || ""}" ${loadAttr} decoding="async" draggable="false" />${playIcon}`;
}

function enableCounterJump({ counterEl, getCurrentIndex, getTotal, onJump }) {
  if (!counterEl || counterEl.dataset.jumpBound === "true") return;

  counterEl.dataset.jumpBound = "true";
  counterEl.classList.add("counter-editable");
  counterEl.title = "Double-click to jump to a post number";

  counterEl.addEventListener("dblclick", (e) => {
    e.stopPropagation();
    if (counterEl.dataset.editing === "true") return;

    const total = getTotal();
    if (total < 1) return;

    const currentIndex = getCurrentIndex();
    counterEl.dataset.editing = "true";

    const wrap = document.createElement("span");
    wrap.className = "counter-jump-wrap";

    const input = document.createElement("input");
    input.type = "number";
    input.className = "counter-jump-input";
    input.min = "1";
    input.max = String(total);
    input.value = String(currentIndex + 1);
    input.setAttribute("aria-label", `Jump to post (1 to ${total})`);

    const suffix = document.createElement("span");
    suffix.textContent = `/ ${String(total).padStart(2, "0")}`;

    wrap.append(input, suffix);
    counterEl.textContent = "";
    counterEl.appendChild(wrap);

    input.focus();
    input.select();

    let finished = false;

    function finish(commit) {
      if (finished) return;
      finished = true;
      delete counterEl.dataset.editing;

      const parsed = parseInt(input.value, 10);
      if (commit && !Number.isNaN(parsed)) {
        const clamped = Math.max(1, Math.min(total, parsed));
        onJump(clamped - 1);
      } else {
        counterEl.textContent = formatCounterText(currentIndex, total);
      }
    }

    input.addEventListener("pointerdown", (ev) => ev.stopPropagation());
    input.addEventListener("click", (ev) => ev.stopPropagation());
    input.addEventListener("keydown", (ev) => {
      ev.stopPropagation();
      if (ev.key === "Enter") {
        ev.preventDefault();
        finish(true);
      } else if (ev.key === "Escape") {
        ev.preventDefault();
        finish(false);
      }
    });
    input.addEventListener("blur", () => finish(true));
  });
}

/* =========================================================
   4. SWIPEABLE 3D CAROUSEL (INSTANT STATIC JSON)
   ========================================================= */
async function initSocialCarousel() {
  const dom = {
    track: document.getElementById("carousel-track"),
    viewport: document.getElementById("carousel-viewport"),
    desc: document.getElementById("platform-desc"),
    counter: document.getElementById("post-counter"),
    visitBtn: document.getElementById("visit-profile-btn"),
    tabs: document.querySelectorAll(".tab-btn"),
  };

  const state = {
    platform: "facebook",
    activeIndex: 0,
    isDragging: false,
    didDrag: false,
    dragStartX: 0,
    dragDeltaX: 0,
    pressedCard: null,
    wheelLocked: false,
  };

  let allFeeds = { facebook: [], instagram: [], tiktok: [] };
  try {
    const res = await fetch("data/socials.json");
    if (res.ok) allFeeds = await res.json();
  } catch (err) {
    console.error("Run `node sync-socials.mjs` to generate data/socials.json:", err);
  }

  const getActivePosts = () => allFeeds[state.platform] || [];

  function updateCarousel(liveOffsetPx = 0) {
    const cards = dom.track.querySelectorAll(".post-card");
    const spacing = window.innerWidth < 820 ? 255 : 325;
    const shiftRatio = liveOffsetPx / spacing;

    cards.forEach((card, idx) => {
      card.dataset.index = String(idx);
      const offset = idx - state.activeIndex + shiftRatio;
      const absOffset = Math.abs(offset);

      const angle = Math.max(-28, Math.min(28, -offset * 28));
      const tx = offset * spacing;
      const tz = 40 - Math.min(1, absOffset) * 130 - Math.max(0, absOffset - 1) * 35;
      const scale = 1 - Math.min(0.12, absOffset * 0.1);

      card.style.transform = `translate(-50%, -50%) translateX(${tx}px) translateZ(${tz}px) rotateY(${angle}deg) scale(${scale})`;
      card.style.zIndex = Math.round(20 - absOffset * 3);
      card.style.opacity = absOffset > 2.3 ? 0 : 1 - Math.min(0.18, absOffset * 0.08);
      card.style.pointerEvents = absOffset > 2 ? "none" : "auto";
      card.style.visibility = absOffset > 3.5 ? "hidden" : "visible";

      card.classList.toggle("is-active", absOffset < 0.35);
      card.classList.toggle("is-side", absOffset >= 0.35);
    });

    if (dom.counter.dataset.editing !== "true") {
      dom.counter.textContent = formatCounterText(state.activeIndex, cards.length);
    }
  }

  function goToIndex(targetIndex) {
    const maxIndex = Math.max(0, getActivePosts().length - 1);
    state.activeIndex = Math.max(0, Math.min(maxIndex, targetIndex));
    updateCarousel(0);
  }

  function stepIndex(delta) {
    goToIndex(state.activeIndex + delta);
  }

  function renderPlatform(platformKey) {
    state.platform = platformKey;
    state.activeIndex = 0;
    state.dragDeltaX = 0;
    delete dom.counter.dataset.editing;

    const meta = PLATFORM_META[platformKey];
    const posts = getActivePosts();
    dom.desc.textContent = meta.description;
    dom.visitBtn.href = meta.profileUrl;

    dom.track.innerHTML = posts
      .map(
        (post, idx) => `
        <article class="post-card" data-index="${idx}" data-url="${post.url}">
          <div class="card-media">${buildMediaHTML(post, idx < 3)}</div>
          <div class="card-overlay">
            <span class="card-date">${post.date || ""}</span>
            <div class="card-bottom">
              <h2>${post.title || "View Post"}</h2>
              <div class="card-tags">
                ${(post.tags || []).map((t) => `<span class="card-tag">${t}</span>`).join("")}
              </div>
            </div>
          </div>
        </article>`
      )
      .join("");

    // Entrance glide
    const cards = dom.track.querySelectorAll(".post-card");
    cards.forEach((card) => {
      card.style.transition = "none";
      card.style.opacity = "0";
    });
    updateCarousel(240);

    void dom.track.offsetWidth;
    cards.forEach((card) => {
      card.style.transition = "";
    });
    requestAnimationFrame(() => updateCarousel(0));
  }

  function finishSwipe() {
    if (!state.isDragging) return;
    state.isDragging = false;
    dom.viewport.classList.remove("is-dragging");

    if (!state.didDrag && state.pressedCard) {
      const idx = Number(state.pressedCard.dataset.index);
      const url = state.pressedCard.dataset.url;
      if (idx === state.activeIndex && url) {
        window.open(url, "_blank", "noopener");
      } else {
        state.activeIndex = idx;
      }
    } else if (state.dragDeltaX < -55) {
      stepIndex(1);
    } else if (state.dragDeltaX > 55) {
      stepIndex(-1);
    }

    state.pressedCard = null;
    state.dragDeltaX = 0;
    updateCarousel(0);
  }

  function bindEvents() {
    dom.viewport.addEventListener("pointerdown", (e) => {
      state.isDragging = true;
      state.didDrag = false;
      state.dragStartX = e.clientX;
      state.dragDeltaX = 0;
      state.pressedCard = e.target.closest(".post-card");
      dom.viewport.classList.add("is-dragging");
    });

    window.addEventListener("pointermove", (e) => {
      if (!state.isDragging) return;
      state.dragDeltaX = e.clientX - state.dragStartX;
      if (Math.abs(state.dragDeltaX) > 8) state.didDrag = true;
      updateCarousel(state.dragDeltaX);
    });

    window.addEventListener("pointerup", finishSwipe);
    window.addEventListener("pointercancel", finishSwipe);

    dom.viewport.addEventListener(
      "wheel",
      (e) => {
        const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
        if (Math.abs(delta) < 18 || state.wheelLocked) return;

        e.preventDefault();
        state.wheelLocked = true;
        stepIndex(delta > 0 ? 1 : -1);
        setTimeout(() => (state.wheelLocked = false), 320);
      },
      { passive: false }
    );

    window.addEventListener("keydown", (e) => {
      if (document.activeElement?.tagName === "INPUT") return;
      if (e.key === "ArrowLeft") stepIndex(-1);
      if (e.key === "ArrowRight") stepIndex(1);
    });

    dom.tabs.forEach((btn) => {
      btn.addEventListener("click", () => {
        dom.tabs.forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        renderPlatform(btn.dataset.platform);
      });
    });

    window.addEventListener("resize", () => updateCarousel(0));
  }

  enableCounterJump({
    counterEl: dom.counter,
    getCurrentIndex: () => state.activeIndex,
    getTotal: () => getActivePosts().length,
    onJump: goToIndex,
  });

  bindEvents();
  renderPlatform("facebook");
}

/* =========================================================
   BOOT APP
   ========================================================= */
initSpiderBackground();
initInteractiveTitle();
initSocialCarousel();