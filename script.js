// 1. Accurate Philippine Date & Time (12-hour format without AM/PM)
function updatePhilippineClock() {
  const now = new Date();

  const dateText = new Intl.DateTimeFormat("en-PH", {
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

  const timeText = parts
    .filter((p) => p.type === "hour" || p.type === "literal" || p.type === "minute")
    .map((p) => p.value)
    .join("")
    .trim();

  document.getElementById("ph-date").textContent = dateText;
  document.getElementById("ph-time").textContent = timeText;
}

updatePhilippineClock();
setInterval(updatePhilippineClock, 1000);

// 2 & 3. Envelope Modal Controls + Load Separate Letter File per Sticker
const modal = document.getElementById("sticker-modal");
const envelope = document.getElementById("envelope");
const envPaper = document.getElementById("env-paper");
const modalBody = document.getElementById("modal-body");
const closeBtn = document.getElementById("modal-close");

async function openStickerModal(id) {
  // Reset envelope back to closed state
  envelope.classList.remove("is-open", "is-extracted");
  modalBody.innerHTML = "<p>Loading letter...</p>";
  modal.classList.remove("hidden");

  try {
    const response = await fetch(`letters/${id}.html`);
    if (!response.ok) throw new Error("Letter not found");
    modalBody.innerHTML = await response.text();
    if (typeof initCardDeck === "function") initCardDeck();
  } catch {
    modalBody.innerHTML = `<h3>${id}</h3><p>Create <code>letters/${id}.html</code> to add content for this sticker.</p>`;
  }
}

// Click 1: Open envelope & slide paper up ~50%
envelope.addEventListener("click", () => {
  if (!envelope.classList.contains("is-open")) {
    envelope.classList.add("is-open");
  }
});

// Click 2 (on the peeking paper): Detach paper & hide envelope
envPaper.addEventListener("click", (e) => {
  if (envelope.classList.contains("is-open") && !envelope.classList.contains("is-extracted")) {
    e.stopPropagation();
    envelope.classList.add("is-extracted");
  }
});

function closeEnvelopeModal() {
  modal.classList.add("hidden");
  envelope.classList.remove("is-open", "is-extracted");
}

closeBtn.addEventListener("click", closeEnvelopeModal);
modal.addEventListener("click", (e) => {
  if (e.target === modal || e.target.id === "envelope-stage") {
    closeEnvelopeModal();
  }
});

// 4. Smooth GPU-Accelerated Dragging + Click Detection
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

    // Lock to top/left in pixels so bottom-anchored stickers drag cleanly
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

    if (Math.hypot(dx, dy) > 5) {
      hasMoved = true;
    }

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
      openStickerModal(sticker.dataset.id);
    }
  });
});