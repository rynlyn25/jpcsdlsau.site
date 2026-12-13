import fs from "node:fs/promises";
import path from "node:path";
import vm from "node:vm";

/* =========================================================
   1. CONFIG & STATIC TIKTOK LINKS
   ========================================================= */
const DEFAULT_FB_SINCE = "2014-06-12";

const TIKTOK_POSTS = [
  { url: "https://www.tiktok.com/@jpcsdlsau/video/7708705408294178069", date: "(NOV 2026)" },
  { url: "https://www.tiktok.com/@jpcsdlsau/video/7708705244389182740", date: "(NOV 2026)" },
  { url: "https://www.tiktok.com/@jpcsdlsau/video/7705725346695433490", date: "(NOV 2026)" },
  { url: "https://www.tiktok.com/@jpcsdlsau/video/7701595120851897601", date: "(OCT 2026)" },
  { url: "https://www.tiktok.com/@jpcsdlsau/video/7697495241498053896", date: "(OCT 2026)" },
  { url: "https://www.tiktok.com/@jpcsdlsau/video/7693966715113229575", date: "(OCT 2026)" },
  { url: "https://www.tiktok.com/@jpcsdlsau/video/7693966179798420744", date: "(OCT 2026)" },
];

/* =========================================================
   2. SHARED HELPERS
   ========================================================= */
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function formatDateTag(isoDate) {
  if (!isoDate) return "";
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return "";
  return `(${date.toLocaleDateString("en-US", { month: "short", year: "numeric" }).toUpperCase()})`;
}

function cleanCaption(text, fallback = "View Post") {
  if (!text) return fallback;
  const firstLine = text.split("\n").find((line) => line.trim().length > 0) || text;
  return firstLine.trim().slice(0, 56);
}

function isRealToken(token) {
  return Boolean(token && !token.includes("PASTE_YOUR_"));
}

function sanitizeId(rawId) {
  return String(rawId).replace(/[^a-zA-Z0-9_-]/g, "_");
}

async function loadConfig() {
  const raw = await fs.readFile("config.js", "utf8");
  const sandbox = { window: {} };
  vm.runInNewContext(raw, sandbox);
  return sandbox.window.AUTO_SYNC || {};
}

async function downloadImage(url, folder, baseName) {
  if (!url) return null;
  await fs.mkdir(folder, { recursive: true });

  // Reuse already-downloaded image if present
  for (const ext of [".jpg", ".png", ".webp"]) {
    const existing = path.join(folder, `${baseName}${ext}`);
    try {
      await fs.access(existing);
      return existing.replaceAll("\\", "/");
    } catch {
      // File not cached yet
    }
  }

  try {
    const res = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0" } });
    if (!res.ok) return null;

    const ct = res.headers.get("content-type") || "";
    const ext = ct.includes("png") ? ".png" : ct.includes("webp") ? ".webp" : ".jpg";
    const filePath = path.join(folder, `${baseName}${ext}`);
    await fs.writeFile(filePath, Buffer.from(await res.arrayBuffer()));
    return filePath.replaceAll("\\", "/");
  } catch {
    return null;
  }
}

async function downloadPostMedia(remoteUrls, folder, safeId) {
  const urls = remoteUrls.filter(Boolean);
  if (urls.length === 0) return { image: null, images: null, extraCount: 0 };

  if (urls.length > 1) {
    const saved = [];
    for (let i = 0; i < Math.min(4, urls.length); i++) {
      const localPath = await downloadImage(urls[i], folder, `${safeId}_${i}`);
      if (localPath) saved.push(localPath);
    }
    return {
      image: saved.length === 1 ? saved[0] : null,
      images: saved.length > 1 ? saved : null,
      extraCount: Math.max(0, urls.length - 4),
    };
  }

  const single = await downloadImage(urls[0], folder, safeId);
  return { image: single, images: null, extraCount: 0 };
}

/* =========================================================
   3. FACEBOOK SYNC
   ========================================================= */
async function syncFacebook(cfg = {}) {
  const { pageId, accessToken } = cfg;
  if (!pageId || !isRealToken(accessToken)) {
    console.log("Skipping Facebook (no real token in config.js).");
    return [];
  }

  const sinceStr = (cfg.since || "").trim() || DEFAULT_FB_SINCE;
  const sinceDate = new Date(`${sinceStr}T00:00:00+08:00`);
  const validSince = !Number.isNaN(sinceDate.getTime());
  const sinceParam = validSince ? `&since=${Math.floor(sinceDate.getTime() / 1000)}` : "";

  const fields =
    "id,message,story,created_time,permalink_url,full_picture,attachments{media_type,media,subattachments{media}}";

  let nextUrl =
    `https://graph.facebook.com/v21.0/${pageId}/posts` +
    `?fields=${encodeURIComponent(fields)}${sinceParam}&limit=100&access_token=${encodeURIComponent(accessToken)}`;

  const posts = [];

  while (nextUrl) {
    const res = await fetch(nextUrl);
    const json = await res.json();
    if (!res.ok || json.error) {
      console.error("Facebook error:", json.error?.message || res.status);
      break;
    }

    for (const p of json.data || []) {
      if (validSince && p.created_time && new Date(p.created_time) < sinceDate) continue;

      const att = p.attachments?.data?.[0];
      const subImages = (att?.subattachments?.data || []).map((s) => s.media?.image?.src).filter(Boolean);
      const remoteUrls = subImages.length > 0 ? subImages : [att?.media?.image?.src || p.full_picture];

      const media = await downloadPostMedia(remoteUrls, "images/posts/fb", sanitizeId(p.id));
      if (!media.image && !media.images) continue;

      const isVideo = att?.media_type === "video";
      const fullCaption = p.message || p.story || "";

      posts.push({
        url: p.permalink_url,
        title: cleanCaption(fullCaption, "Facebook Post"),
        caption: fullCaption,
        date: formatDateTag(p.created_time),
        images: media.images,
        extraCount: media.extraCount,
        image: media.image,
        isVideo,
        tags: [media.images ? "Collage" : isVideo ? "Video" : "Post"],
      });
    }

    nextUrl = json.paging?.next || null;
  }

  console.log(`Synced ${posts.length} Facebook posts.`);
  return posts;
}

/* =========================================================
   4. INSTAGRAM SYNC
   ========================================================= */
async function syncInstagram(cfg = {}) {
  const { igAccountId, accessToken } = cfg;
  if (!isRealToken(accessToken)) {
    console.log("Skipping Instagram (no real token in config.js).");
    return [];
  }

  const fields =
    "id,caption,media_type,media_url,thumbnail_url,permalink,timestamp,children{media_type,media_url,thumbnail_url}";
  const baseUrl = accessToken.startsWith("IG")
    ? "https://graph.instagram.com/me/media"
    : `https://graph.facebook.com/v21.0/${igAccountId}/media`;

  let nextUrl =
    `${baseUrl}?fields=${encodeURIComponent(fields)}&limit=100&access_token=${encodeURIComponent(accessToken)}`;

  const posts = [];

  while (nextUrl) {
    const res = await fetch(nextUrl);
    const json = await res.json();
    if (!res.ok || json.error) {
      console.error("Instagram error:", json.error?.message || res.status);
      break;
    }

    for (const p of json.data || []) {
      const isVideo = p.media_type === "VIDEO";
      const children = (p.children?.data || [])
        .map((c) => (c.media_type === "VIDEO" ? c.thumbnail_url : c.media_url))
        .filter(Boolean);
      const remoteUrls = children.length > 0 ? children : [isVideo ? p.thumbnail_url : p.media_url];

      const media = await downloadPostMedia(remoteUrls, "images/posts/ig", sanitizeId(p.id));
      if (!media.image && !media.images) continue;

      posts.push({
        url: p.permalink,
        title: cleanCaption(p.caption, "Instagram Post"),
        caption: p.caption || "",
        date: formatDateTag(p.timestamp),
        images: media.images,
        extraCount: media.extraCount,
        image: media.image,
        isVideo,
        tags: [media.images ? "Carousel" : isVideo ? "Reel" : "Post"],
      });
    }

    nextUrl = json.paging?.next || null;
  }

  console.log(`Synced ${posts.length} Instagram posts.`);
  return posts;
}

/* =========================================================
   5. TIKTOK SYNC (oEmbed + tikwm fallback)
   ========================================================= */
async function syncTikTok() {
  const posts = [];
  let usedTikwm = false;

  for (const item of TIKTOK_POSTS) {
    const cleanUrl = item.url.split("?")[0];
    const vidId = sanitizeId(cleanUrl.split("/").pop() || posts.length);
    let title = item.title || "TikTok Video";
    let remoteUrls = [];
    let isVideo = true;

    try {
      const res = await fetch(`https://www.tiktok.com/oembed?url=${encodeURIComponent(cleanUrl)}`);
      if (res.ok) {
        const data = await res.json();
        if (data.thumbnail_url) remoteUrls = [data.thumbnail_url];
        title = item.title || cleanCaption(data.title, "TikTok Video");
      }
    } catch {
      // Fall through to tikwm
    }

    if (remoteUrls.length === 0) {
      if (usedTikwm) await sleep(1200);
      usedTikwm = true;

      try {
        const res = await fetch(`https://www.tikwm.com/api/?url=${encodeURIComponent(cleanUrl)}`);
        if (res.ok) {
          const d = (await res.json())?.data;
          if (d) {
            title = item.title || cleanCaption(d.title, "TikTok Video");
            if (Array.isArray(d.images) && d.images.length > 1) {
              remoteUrls = d.images.slice(0, 4);
              isVideo = false;
            } else if (d.cover || d.origin_cover) {
              remoteUrls = [d.cover || d.origin_cover];
            }
          }
        }
      } catch {
        // Skip unreachable video
      }
    }

    const media = await downloadPostMedia(remoteUrls, "images/posts/tt", vidId);
    if (!media.image && !media.images) continue;

    posts.push({
      url: cleanUrl,
      title,
      date: item.date || "",
      images: media.images,
      extraCount: 0,
      image: media.image,
      isVideo,
      tags: [media.images ? "Collage" : "Video"],
    });
  }

  console.log(`Synced ${posts.length} TikTok posts.`);
  return posts;
}

/* =========================================================
   6. MAIN ENTRYPOINT
   ========================================================= */
async function main() {
  const cfg = await loadConfig();
  const facebook = await syncFacebook(cfg.facebook);
  const instagram = await syncInstagram(cfg.instagram);
  const tiktok = await syncTikTok();

  await fs.mkdir("data", { recursive: true });
  await fs.writeFile(
    "data/socials.json",
    JSON.stringify({ updatedAt: new Date().toISOString(), facebook, instagram, tiktok }, null, 2)
  );
  console.log("Saved data/socials.json!");
}

main();