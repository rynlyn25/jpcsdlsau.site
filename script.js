/* =========================================================
   CONFIG — RARITY POOL & LINKED STICKER PAGES
   ========================================================= */
const STICKER_PAGES = {
  "polaroid-jpcs": "jpcs-socials.html",
  "cat-setup": "multimedia-crate.html",
  "smiski": "officers.html",
  "bunny": "graduates.html",
  "mei": "deans-list.html",
  "calendar": "aol-instant-messenger.html",
  "phone": "contact-claw.html",
  "receiptify": "receipt.html",
};

const REDIRECT_DELAY_MS = 2000;

const ENVELOPE_PULLS = [
  // Common (55% total)
  { src: "images/memes/627f8e9e33e8a56b5e4fe17e44120784.jpg", rarity: "common", label: "Common", chance: 13.75 },
  { src: "images/memes/65c0c5cecdd83def23c2949fce9375e1.jpg", rarity: "common", label: "Common", chance: 13.75 },
  { src: "images/memes/460a454b3317b788852959ae16fd7315.jpg", rarity: "common", label: "Common", chance: 13.75 },
  { src: "images/memes/b3561991f16393c58f6fd8bbdc81310d.jpg", rarity: "common", label: "Common", chance: 13.75 },

  // Uncommon (28% total)
  { src: "images/memes/ee476510a9e16ce6a2df3f25d97490fa.jpg", rarity: "uncommon", label: "Uncommon", chance: 9.34 },
  { src: "images/memes/684d8039017511287d2933340b6c5d69.jpg", rarity: "uncommon", label: "Uncommon", chance: 9.33 },
  { src: "images/memes/b9da28c4a3e9355a0ed157a02c7625fa.jpg", rarity: "uncommon", label: "Uncommon", chance: 9.33 },

  // Rare (15% total)
  { src: "images/memes/98370199972dd5fcaffbec9b05ae9edb.jpg", rarity: "rare", label: "Rare", chance: 5 },
  { src: "images/memes/dbda823e9cb592516ab788fabf32204f.jpg", rarity: "rare", label: "Rare", chance: 5 },
  { src: "images/memes/b65933be5f9d546d3b72cde93cd0c401.jpg", rarity: "rare", label: "Rare", chance: 5 },

  // Legendary — Rarest (2%)
  { src: "images/memes/taylor.jpg", rarity: "legendary", label: "✦ Legendary Pull ✦", chance: 2 },
];

const RARITY_CLASSES = ["pull-common", "pull-uncommon", "pull-rare", "pull-legendary"];

/* =========================================================
   1. PHILIPPINE DATE & TIME (12H WITHOUT AM/PM)
   ========================================================= */
function initPhilippineClock() {
  const dateEl = document.getElementById("ph-date");
  const timeEl = document.getElementById("ph-time");
  if (!dateEl || !timeEl) return;

  function renderClock() {
    const now = new Date();

    dateEl.textContent = new Intl.DateTimeFormat("en-PH", {
      timeZone: "Asia/Manila",
      weekday: "long",
      day: "numeric",
      month: "long",
    }).format(now);

    const parts = new Intl.DateTimeFormat("en-PH", {
      timeZone: "Asia/Manila",
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    }).formatToParts(now);

    timeEl.textContent = parts
      .filter((p) => p.type === "hour" || p.type === "literal" || p.type === "minute")
      .map((p) => p.value)
      .join("")
      .trim();
  }

  renderClock();
  setInterval(renderClock, 1000);
}

/* =========================================================
   2. WEIGHTED RARITY ROLLER
   ========================================================= */
function rollEnvelopePull() {
  const totalWeight = ENVELOPE_PULLS.reduce((sum, item) => sum + item.chance, 0);
  let roll = Math.random() * totalWeight;

  for (const item of ENVELOPE_PULLS) {
    roll -= item.chance;
    if (roll <= 0) return item;
  }

  return ENVELOPE_PULLS[0];
}

/* =========================================================
   3. ENVELOPE MODAL (OPEN -> REVEAL -> OPTIONAL 3S REDIRECT)
   ========================================================= */
function initEnvelopeModal() {
  const modal = document.getElementById("sticker-modal");
  const envelope = document.getElementById("envelope");
  const envPaper = document.getElementById("env-paper");
  const modalBody = document.getElementById("modal-body");
  const closeBtn = document.getElementById("modal-close");

  let currentStickerId = null;
  let redirectTimer = null;

  function clearRedirect() {
    clearTimeout(redirectTimer);
    redirectTimer = null;
  }

  function closeModal() {
    clearRedirect();
    modal.classList.add("hidden");
    envelope.classList.remove("is-open", "is-extracted");
    envPaper.classList.remove(...RARITY_CLASSES);
    currentStickerId = null;
  }

  function openModal(stickerId) {
    clearRedirect();
    currentStickerId = stickerId;
    envelope.classList.remove("is-open", "is-extracted");
    envPaper.classList.remove(...RARITY_CLASSES);
    modal.classList.remove("hidden");

    const pull = rollEnvelopePull();
    envPaper.classList.add(`pull-${pull.rarity}`);
    modalBody.innerHTML = `
      <div class="pull-card">
        <span class="rarity-badge rarity-${pull.rarity}">${pull.label} · ${pull.chance}%</span>
        <div class="pull-frame">
          <img src="${pull.src}" alt="${pull.label} pull" draggable="false" />
        </div>
      </div>
    `;
  }

  // Click 1: Open envelope & peek paper up 50%
  envelope.addEventListener("click", () => {
    if (!envelope.classList.contains("is-open")) {
      envelope.classList.add("is-open");
    }
  });

  // Click 2: Extract paper & show picture (redirect after 3s if sticker has a page)
  envPaper.addEventListener("click", (e) => {
    if (!envelope.classList.contains("is-open") || envelope.classList.contains("is-extracted")) {
      return;
    }

    e.stopPropagation();
    envelope.classList.add("is-extracted");

    const targetPage = STICKER_PAGES[currentStickerId];
    if (targetPage) {
      redirectTimer = setTimeout(() => {
        window.location.href = targetPage;
      }, REDIRECT_DELAY_MS);
    }
  });

  // Close via X button, backdrop click, or Escape key
  closeBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    closeModal();
  });

  modal.addEventListener("click", (e) => {
    if (e.target === modal || e.target.id === "envelope-stage") {
      closeModal();
    }
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !modal.classList.contains("hidden")) {
      closeModal();
    }
  });

  return { openModal };
}

/* =========================================================
   4. SMOOTH GPU-ACCELERATED STICKER DRAGGING
   ========================================================= */
function initStickerDragging(onStickerClick) {
  const board = document.getElementById("board");
  let topZIndex = 10;

  document.querySelectorAll(".sticker").forEach((sticker) => {
    let startX = 0;
    let startY = 0;
    let baseLeft = 0;
    let baseTop = 0;
    let isDragging = false;
    let hasMoved = false;

    sticker.addEventListener("pointerdown", (e) => {
      isDragging = true;
      hasMoved = false;
      sticker.classList.add("dragging");

      topZIndex += 1;
      sticker.style.zIndex = topZIndex;

      const rect = sticker.getBoundingClientRect();
      const boardRect = board.getBoundingClientRect();
      baseLeft = rect.left - boardRect.left;
      baseTop = rect.top - boardRect.top;

      sticker.style.bottom = "auto";
      sticker.style.left = `${baseLeft}px`;
      sticker.style.top = `${baseTop}px`;

      startX = e.clientX;
      startY = e.clientY;
      sticker.setPointerCapture(e.pointerId);
    });

    sticker.addEventListener("pointermove", (e) => {
      if (!isDragging) return;

      const dx = e.clientX - startX;
      const dy = e.clientY - startY;
      if (Math.hypot(dx, dy) > 5) hasMoved = true;

      sticker.style.transform = `translate3d(${dx}px, ${dy}px, 0)`;
    });

    sticker.addEventListener("pointerup", (e) => {
      if (!isDragging) return;
      isDragging = false;

      const dx = e.clientX - startX;
      const dy = e.clientY - startY;

      sticker.style.left = `${baseLeft + dx}px`;
      sticker.style.top = `${baseTop + dy}px`;
      sticker.style.transform = "";
      sticker.classList.remove("dragging");

      if (!hasMoved) {
        onStickerClick(sticker.dataset.id);
      }
    });
  });
}

/* =========================================================
   BOOT APP
   ========================================================= */
initPhilippineClock();
const { openModal } = initEnvelopeModal();
initStickerDragging(openModal);