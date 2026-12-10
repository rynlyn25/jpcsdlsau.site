function initCardDeck() {
  const envPaper = document.getElementById("env-paper");
  const deck = document.getElementById("card-deck");
  const nextBtn = document.getElementById("deck-next");

  if (!deck || !nextBtn) {
    envPaper?.classList.remove("is-deck-mode");
    return;
  }

  envPaper.classList.add("is-deck-mode");

  const cards = Array.from(deck.querySelectorAll(".deck-card"));
  let order = cards.map((_, i) => i);
  let isAnimating = false;

  function applyPositions() {
    order.forEach((cardIndex, pos) => {
      cards[cardIndex].setAttribute("data-pos", pos);
    });
  }

  applyPositions();

  // Only open the link when paper is fully extracted AND user clicks the front card's image
  deck.addEventListener("click", (e) => {
    const envelope = document.getElementById("envelope");
    if (!envelope || !envelope.classList.contains("is-extracted")) return;

    const img = e.target.closest(".deck-card[data-pos='0'] img");
    if (!img || img.naturalWidth === 0) return;

    e.stopPropagation();
    const card = img.closest(".deck-card");
    const url = card?.dataset.url;
    if (url) {
      window.open(url, "_blank", "noopener");
    }
  });

  // Shuffle animation: front card arcs out, drops behind, and glides to the back
  nextBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    if (isAnimating || cards.length < 2) return;
    isAnimating = true;

    const frontCard = cards[order[0]];
    frontCard.classList.add("shuffling-out");

    setTimeout(() => {
      frontCard.classList.remove("shuffling-out");
      frontCard.classList.add("shuffling-back");

      order.push(order.shift());
      applyPositions();

      setTimeout(() => {
        frontCard.classList.remove("shuffling-back");
        isAnimating = false;
      }, 320);
    }, 240);
  });
}