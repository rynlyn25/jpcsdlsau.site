/* =========================================================
   AUTO-SYNC CONFIG (PASTE YOUR CREDENTIALS HERE)
   - Facebook:  Page ID + Page Access Token (Meta Graph API)
   - Instagram: IG Access Token (starts with IG...) from
                Instagram API setup with Unified login
   - TikTok:    Automatic via oEmbed + tikwm fallback
   ========================================================= */
const AUTO_SYNC = window.AUTO_SYNC || {
  facebook: { pageId: "", accessToken: "", since: "2026-01-01" },
  instagram: { igAccountId: "", accessToken: "", beholdFeedUrl: "" },
};

const CACHE_TTL_MS = 10 * 60 * 1000; // 10-minute session cache

/* =========================================================
   FALLBACK & TIKTOK LINKS
   ========================================================= */
const SOCIAL_DATA = {
  facebook: {
    description:
      "Swipe left or right to browse our latest announcements and highlights. Click the center box to open the original post.",
    profileUrl: "https://www.facebook.com/JPCSDLSAU",
    posts: [
      {
        url: "https://www.facebook.com/JPCSDLSAU/posts/pfbid02k2MR9SYkLhDKDewSS7abGe69C6hgb5ybBkwU39L2bMTXcxoUjNKDVEwyjVS4LCzjl",
        title: "𝐇𝐀𝐏𝐏𝐘 𝐂𝐎𝐌𝐏𝐔𝐓𝐄𝐑 𝐒𝐄𝐂𝐔𝐑𝐈𝐓𝐘 𝐃𝐀𝐘! 🔐",
        date: "(NOV 2025)",
        tags: ["Post"],
      },
      {
        url: "https://www.facebook.com/JPCSDLSAU/posts/pfbid02trDkMLzRcGrkEJdY4Z3wULCNqAdkbsFdjGxWNXRoFVPjohvR1qzmKJ4awrGkeVPil",
        title: "𝐆𝐎𝐎𝐃 𝐋𝐔𝐂𝐊 𝐎𝐍 𝐘𝐎𝐔𝐑 𝐅𝐈𝐍𝐀𝐋𝐒! 👨‍🏫",
        date: "(NOV 2025)",
        tags: ["Post"],
      },
      {
        url: "https://www.facebook.com/JPCSDLSAU/posts/pfbid0gvNjkfeKpamXAdDia4UMg3inW1BWMiqwUcRYZTNRJoFtkUAyb4fqWkMMSC6tjCMyl",
        title: "‼️ 𝐖𝐞 𝐒𝐭𝐚𝐧𝐝 𝐀𝐠𝐚𝐢𝐧𝐬𝐭 𝐏𝐀𝐗 𝐒𝐈𝐋𝐈𝐂𝐀 ‼️",
        date: "(NOV 2025)",
        tags: ["Post"],
      },
    ],
  },

  instagram: {
    description:
      "Swipe through behind-the-scenes posts and reels. Click the center box to open the original post.",
    profileUrl: "https://www.instagram.com/jpcs.dlsau/",
    posts: [
      {
        url: "https://www.instagram.com/p/DgW3MvMSI5r/",
        date: "(NOV 2026)",
        tags: ["Post"],
      },
      {
        url: "https://www.instagram.com/reel/YOUR_REEL_1/",
        date: "(FEB 2025)",
        tags: ["Reel"],
      },
    ],
  },

  tiktok: {
    description:
      "Swipe to explore short-form trends and recaps. Click the center box to watch the original clip.",
    profileUrl: "https://www.tiktok.com/@jpcsdlsau",
    posts: [
      {
        url: "https://www.tiktok.com/@jpcsdlsau/video/7708705408294178069",
        date: "(NOV 2026)",
        tags: ["Video"],
      },
      {
        url: "https://www.tiktok.com/@jpcsdlsau/video/7708705244389182740",
        date: "(NOV 2026)",
        tags: ["Video"],
      },
      {
        url: "https://www.tiktok.com/@jpcsdlsau/video/7705725346695433490",
        date: "(NOV 2026)",
        tags: ["Video"],
      },
      {
        url: "https://www.tiktok.com/@jpcsdlsau/video/7701595120851897601",
        date: "(OCT 2026)",
        tags: ["Video"],
      },
      {
        url: "https://www.tiktok.com/@jpcsdlsau/video/7697495241498053896",
        date: "(OCT 2026)",
        tags: ["Video"],
      },
      {
        url: "https://www.tiktok.com/@jpcsdlsau/video/7693966715113229575",
        date: "(OCT 2026)",
        tags: ["Video"],
      },
      {
        url: "https://www.tiktok.com/@jpcsdlsau/video/7693966179798420744",
        date: "(OCT 2026)",
        tags: ["Video"],
      },
    ],
  },
};

/* =========================================================
   SHARED HELPERS & SESSION CACHE
   ========================================================= */
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function formatDateTag(isoDate) {
  if (!isoDate) return "";
  const d = new Date(isoDate);
  if (Number.isNaN(d.getTime())) return "";
  return `(${d.toLocaleDateString("en-US", { month: "short", year: "numeric" }).toUpperCase()})`;
}

function cleanCaption(text, fallback = "View Post") {
  if (!text) return fallback;
  const firstLine = text.split("\n").find((line) => line.trim().length > 0) || text;
  return firstLine.trim().slice(0, 56);
}

function hasVisual(post) {
  return Boolean(post.image || (Array.isArray(post.images) && post.images.length > 0));
}

function getCacheSignature(key) {
  return key === "tiktok"
    ? SOCIAL_DATA.tiktok.posts.map((p) => p.url).join("|")
    : "";
}

function readSessionCache(key) {
  try {
    const raw = sessionStorage.getItem(`jpcs_feed_${key}`);
    if (!raw) return null;
    const { savedAt, sig, posts } = JSON.parse(raw);
    if (Date.now() - savedAt > CACHE_TTL_MS || sig !== getCacheSignature(key) || !Array.isArray(posts)) {
      return null;
    }
    return posts;
  } catch {
    return null;
  }
}

function writeSessionCache(key, posts) {
  try {
    if (posts.length > 0) {
      sessionStorage.setItem(
        `jpcs_feed_${key}`,
        JSON.stringify({ savedAt: Date.now(), sig: getCacheSignature(key), posts })
      );
    }
  } catch {
    // Ignore quota/private-mode storage errors
  }
}

function mapInstagramItem(p) {
  const isVideo = p.media_type === "VIDEO" || p.mediaType === "VIDEO";
  const rawChildren = p.children?.data || p.children || [];
  const children = rawChildren
    .map((c) => {
      const childIsVideo = c.media_type === "VIDEO" || c.mediaType === "VIDEO";
      return childIsVideo
        ? c.thumbnail_url || c.thumbnailUrl || null
        : c.media_url || c.mediaUrl || c.thumbnail_url || c.thumbnailUrl || null;
    })
    .filter(Boolean);

  const singleImg = isVideo
    ? p.thumbnail_url || p.thumbnailUrl || null
    : p.media_url || p.mediaUrl || p.thumbnail_url || p.thumbnailUrl || null;

  if (children.length === 0 && !singleImg) return null;

  return {
    url: p.permalink,
    title: cleanCaption(p.caption, "Instagram Post"),
    date: formatDateTag(p.timestamp),
    images: children.length > 1 ? children.slice(0, 4) : null,
    extraCount: children.length > 4 ? children.length - 4 : 0,
    image: children.length <= 1 ? children[0] || singleImg : null,
    isVideo,
    tags: [children.length > 1 ? "Carousel" : isVideo ? "Reel" : "Post"],
  };
}

/* =========================================================
   PROGRESSIVE FEED LOADERS (FAST FIRST BATCH + BACKGROUND)
   ========================================================= */
async function fetchFacebookPosts(onBatch) {
  const { pageId, accessToken, since } = AUTO_SYNC.facebook;
  if (!pageId || !accessToken) return [];

  const sinceDate = new Date(`${since || "2026-01-01"}T00:00:00+08:00`);
  const sinceUnix = Math.floor(sinceDate.getTime() / 1000);

  const fields =
    "message,story,created_time,permalink_url,full_picture,attachments{media_type,media,subattachments{media}}";
  // Smaller first page (limit=20) so the first cards render in under a second
  let nextUrl =
    `https://graph.facebook.com/v21.0/${pageId}/posts` +
    `?fields=${encodeURIComponent(fields)}` +
    `&since=${sinceUnix}` +
    `&limit=20` +
    `&access_token=${encodeURIComponent(accessToken)}`;

  const allPosts = [];

  while (nextUrl) {
    const res = await fetch(nextUrl);
    const json = await res.json();
    if (!res.ok || json.error) {
      console.error("Facebook API error:", json.error || res.status);
      break;
    }

    const batch = [];
    for (const p of json.data || []) {
      if (p.created_time && new Date(p.created_time) < sinceDate) continue;

      const att = p.attachments?.data?.[0];
      const subs = att?.subattachments?.data || [];
      const collageImgs = subs.map((s) => s.media?.image?.src).filter(Boolean);
      const singleImg = att?.media?.image?.src || p.full_picture || null;

      if (collageImgs.length === 0 && !singleImg) continue;

      const isVideo = att?.media_type === "video";
      batch.push({
        url: p.permalink_url,
        title: cleanCaption(p.message || p.story, "Facebook Post"),
        date: formatDateTag(p.created_time),
        images: collageImgs.length > 1 ? collageImgs.slice(0, 4) : null,
        extraCount: collageImgs.length > 4 ? collageImgs.length - 4 : 0,
        image: collageImgs.length <= 1 ? collageImgs[0] || singleImg : null,
        isVideo,
        tags: [collageImgs.length > 1 ? "Collage" : isVideo ? "Video" : "Post"],
      });
    }

    if (batch.length) {
      allPosts.push(...batch);
      onBatch?.(batch, allPosts);
    }

    // Bump limit to 100 for remaining background pages
    nextUrl = json.paging?.next
      ? json.paging.next.replace("limit=20", "limit=100")
      : null;
  }

  return allPosts;
}

async function fetchInstagramPosts(onBatch) {
  const { igAccountId, accessToken, beholdFeedUrl } = AUTO_SYNC.instagram;

  if (beholdFeedUrl) {
    const res = await fetch(beholdFeedUrl);
    if (!res.ok) throw new Error("Behold feed error");
    const data = await res.json();
    const items = Array.isArray(data) ? data : data.posts || [];
    const mapped = items.map(mapInstagramItem).filter(Boolean);
    if (mapped.length) onBatch?.(mapped, mapped);
    return mapped;
  }

  if (!accessToken) return [];

  const fields =
    "id,caption,media_type,media_url,thumbnail_url,permalink,timestamp,children{media_type,media_url,thumbnail_url}";

  // Unified login (EAA...) uses graph.facebook.com/{igAccountId}/media
  const baseUrl = accessToken.startsWith("IG")
    ? "https://graph.instagram.com/me/media"
    : `https://graph.facebook.com/v21.0/${igAccountId}/media`;

  let nextUrl =
    `${baseUrl}?fields=${encodeURIComponent(fields)}` +
    `&limit=20` +
    `&access_token=${encodeURIComponent(accessToken)}`;

  const allPosts = [];

  while (nextUrl) {
    const res = await fetch(nextUrl);
    const json = await res.json();
    if (!res.ok || json.error) {
      console.error("Instagram API error:", json.error || res.status);
      break;
    }

    const batch = (json.data || []).map(mapInstagramItem).filter(Boolean);
    if (batch.length) {
      allPosts.push(...batch);
      onBatch?.(batch, allPosts);
    }

    nextUrl = json.paging?.next
      ? json.paging.next.replace("limit=20", "limit=100")
      : null;
  }

  return allPosts;
}

async function fetchTikTokPosts(onBatch) {
  const results = [];
  let usedTikwm = false;

  for (const post of SOCIAL_DATA.tiktok.posts) {
    const cleanUrl = post.url.split("?")[0];
    let hydrated = null;

    try {
      const res = await fetch(
        `https://www.tiktok.com/oembed?url=${encodeURIComponent(cleanUrl)}`
      );
      if (res.ok) {
        const data = await res.json();
        if (data.thumbnail_url) {
          hydrated = {
            ...post,
            url: cleanUrl,
            image: data.thumbnail_url,
            title: post.title || cleanCaption(data.title, "TikTok Video"),
            isVideo: true,
          };
        }
      }
    } catch (err) {
      console.warn("TikTok oEmbed failed, trying fallback:", cleanUrl, err);
    }

    if (!hydrated) {
      if (usedTikwm) await sleep(1200);
      usedTikwm = true;

      try {
        const res = await fetch(
          `https://www.tikwm.com/api/?url=${encodeURIComponent(cleanUrl)}`
        );
        if (res.ok) {
          const json = await res.json();
          const d = json?.data;
          if (d) {
            const imgs =
              Array.isArray(d.images) && d.images.length > 1 ? d.images.slice(0, 4) : null;
            hydrated = {
              ...post,
              url: cleanUrl,
              images: imgs,
              extraCount: d.images?.length > 4 ? d.images.length - 4 : 0,
              image: imgs ? null : d.cover || d.origin_cover || null,
              title: post.title || cleanCaption(d.title, "TikTok Video"),
              isVideo: !imgs,
              tags: [imgs ? "Collage" : "Video"],
            };
          }
        }
      } catch (err) {
        console.warn("TikTok fallback failed:", cleanUrl, err);
      }
    }

    if (hydrated && hasVisual(hydrated)) {
      results.push(hydrated);
      onBatch?.([hydrated], results);
    }
  }

  return results;
}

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
   3. SWIPEABLE 3D CAROUSEL (PROGRESSIVE + LAZY IMAGES)
   ========================================================= */
function buildMediaHTML(post, eager) {
  const loadAttr = eager ? 'loading="eager" fetchpriority="high"' : 'loading="lazy"';

  if (Array.isArray(post.images) && post.images.length > 1) {
    const tiles = post.images
      .map((src, i) => {
        const badge =
          i === post.images.length - 1 && post.extraCount
            ? `<div class="collage-more">+${post.extraCount}</div>`
            : "";
        return `<div class="collage-tile"><img src="${src}" alt="${post.title || ""}" ${loadAttr} decoding="async" referrerpolicy="no-referrer" draggable="false" />${badge}</div>`;
      })
      .join("");
    return `<div class="collage-grid count-${post.images.length}">${tiles}</div>`;
  }

  const playIcon = post.isVideo ? '<div class="video-play" aria-hidden="true"></div>' : "";
  return `<img src="${post.image}" alt="${post.title || ""}" ${loadAttr} decoding="async" referrerpolicy="no-referrer" draggable="false" />${playIcon}`;
}

function createCardElement(post, idx) {
  const card = document.createElement("article");
  card.className = "post-card";
  card.dataset.index = String(idx);
  card.dataset.url = post.url || "";
  card.innerHTML = `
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
  `;
  return card;
}

function initSocialCarousel() {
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

  const memoryCache = new Map();
  const activeFetches = new Map();
  const loaders = {
    facebook: fetchFacebookPosts,
    instagram: fetchInstagramPosts,
    tiktok: fetchTikTokPosts,
  };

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

    const curr = cards.length ? String(state.activeIndex + 1).padStart(2, "0") : "00";
    const total = String(cards.length).padStart(2, "0");
    dom.counter.textContent = `${curr} / ${total}`;
  }

  function stepIndex(delta) {
    const maxIndex = Math.max(0, dom.track.querySelectorAll(".post-card").length - 1);
    state.activeIndex = Math.max(0, Math.min(maxIndex, state.activeIndex + delta));
    updateCarousel(0);
  }

  function attachBrokenImageGuard(card) {
    card.querySelectorAll("img").forEach((img) => {
      img.addEventListener("error", () => {
        if (!card.isConnected) return;
        card.remove();
        const remaining = dom.track.querySelectorAll(".post-card").length;
        state.activeIndex = Math.max(0, Math.min(state.activeIndex, remaining - 1));
        updateCarousel(0);
      });
    });
  }

  function appendCards(posts, animateEntrance = false) {
    const startIdx = dom.track.querySelectorAll(".post-card").length;
    const fragment = document.createDocumentFragment();
    const addedCards = [];

    posts.forEach((post, i) => {
      const card = createCardElement(post, startIdx + i);
      attachBrokenImageGuard(card);
      if (animateEntrance) {
        card.style.transition = "none";
        card.style.opacity = "0";
      }
      fragment.appendChild(card);
      addedCards.push(card);
    });

    dom.track.appendChild(fragment);

    if (animateEntrance) {
      updateCarousel(240);
      void dom.track.offsetWidth;
      addedCards.forEach((card) => {
        card.style.transition = "";
      });
      requestAnimationFrame(() => updateCarousel(0));
    } else {
      updateCarousel(0);
    }
  }

  function startBackgroundFetch(platformKey) {
    if (memoryCache.has(platformKey) || activeFetches.has(platformKey)) return;

    const cached = readSessionCache(platformKey);
    if (cached) {
      memoryCache.set(platformKey, cached);
      return;
    }

    const promise = loaders[platformKey]((batch) => {
      if (state.platform !== platformKey) return;
      const isFirstBatch = dom.track.querySelectorAll(".post-card").length === 0;
      appendCards(batch, isFirstBatch);
    })
      .then((allPosts) => {
        const clean = allPosts.filter(hasVisual);
        memoryCache.set(platformKey, clean);
        writeSessionCache(platformKey, clean);
        if (state.platform === platformKey && dom.track.querySelectorAll(".post-card").length === 0) {
          dom.counter.textContent = "00 / 00";
        }
        return clean;
      })
      .catch((err) => {
        console.error(`Failed loading ${platformKey}:`, err);
        return [];
      })
      .finally(() => {
        activeFetches.delete(platformKey);
      });

    activeFetches.set(platformKey, promise);
  }

  function renderPlatform(platformKey) {
    state.platform = platformKey;
    state.activeIndex = 0;
    state.dragDeltaX = 0;

    const meta = SOCIAL_DATA[platformKey];
    dom.desc.textContent = meta.description;
    dom.visitBtn.href = meta.profileUrl;
    dom.track.innerHTML = "";
    dom.counter.textContent = "...";

    // Instant load from memory or sessionStorage cache if available
    const cached = memoryCache.get(platformKey) || readSessionCache(platformKey);
    if (cached) {
      memoryCache.set(platformKey, cached);
      appendCards(cached, true);
      return;
    }

    // Otherwise stream batches in progressively as soon as page 1 returns
    startBackgroundFetch(platformKey);
  }

  // Pointer drag + click-to-open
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

  // Load Facebook first, then quietly prefetch Instagram & TikTok after 1.5s
  renderPlatform("facebook");
  setTimeout(() => {
    startBackgroundFetch("instagram");
    startBackgroundFetch("tiktok");
  }, 1500);
}

/* =========================================================
   BOOT APP
   ========================================================= */
initSpiderBackground();
initInteractiveTitle();
initSocialCarousel();