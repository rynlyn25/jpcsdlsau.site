import fs from "node:fs/promises";
import path from "node:path";
import vm from "node:vm";

/* =========================================================
   TIKTOK LINKS TO SYNC (add new links here anytime)
   ========================================================= */
const TIKTOK_POSTS = [
  { url: "https://www.tiktok.com/@jpcsdlsau/video/7708705408294178069", date: "(NOV 2026)" },
  { url: "https://www.tiktok.com/@jpcsdlsau/video/7708705244389182740", date: "(NOV 2026)" },
  { url: "https://www.tiktok.com/@jpcsdlsau/video/7705725346695433490", date: "(NOV 2026)" },
  { url: "https://www.tiktok.com/@jpcsdlsau/video/7701595120851897601", date: "(OCT 2026)" },
  { url: "https://www.tiktok.com/@jpcsdlsau/video/7697495241498053896", date: "(OCT 2026)" },
  { url: "https://www.tiktok.com/@jpcsdlsau/video/7693966715113229575", date: "(OCT 2026)" },
  { url: "https://www.tiktok.com/@jpcsdlsau/video/7693966179798420744", date: "(OCT 2026)" },
];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function formatDateTag(isoDate) {
  if (!isoDate) return "";
  const d = new Date(isoDate);
  if (Number.isNaN(d.getTime())) return "";
  return `(${d.toLocaleDateString("en-US", { month: "short", year: "numeric" }).toUpperCase()})`;
}

function cleanCaption(text, fallback = "View Post") {
  if (!text) return fallback;
  const firstLine = text.split("\n").find((l) => l.trim().length > 0) || text;
  return firstLine.trim().slice(0, 56);
}

function isRealToken(token) {
  return Boolean(token && !token.includes("PASTE_YOUR_"));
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

  // Skip if already downloaded previously
  for (const ext of [".jpg", ".png", ".webp"]) {
    const existing = path.join(folder, `${baseName}${ext}`);
    try {
      await fs.access(existing);
      return existing.replaceAll("\\", "/");
    } catch {
      // Not cached yet
    }
  }

  try {
    const res = await fetch(url, {
      headers: { "User-Agent": "Mozilla/5.0" },
    });
    if (!res.ok) return null;

    const ct = res.headers.get("content-type") || "";
    const ext = ct.includes("png") ? ".png" : ct.includes("webp") ? ".webp" : ".jpg";
    const filePath = path.join(folder, `${baseName}${ext}`);
    const buffer = Buffer.from(await res.arrayBuffer());
    await fs.writeFile(filePath, buffer);
    return filePath.replaceAll("\\", "/");
  } catch {
    return null;
  }
}

/* ---------------- FACEBOOK (2026-01-01 to recent) ---------------- */
async function syncFacebook(cfg = {}) {
  const { pageId, accessToken, since = "2026-01-01" } = cfg;
  if (!pageId || !isRealToken(accessToken)) {
    console.log("Skipping Facebook (no real token in config.js).");
    return [];
  }

  const sinceDate = new Date(`${since}T00:00:00+08:00`);
  const sinceUnix = Math.floor(sinceDate.getTime() / 1000);
  const fields =
    "id,message,story,created_time,permalink_url,full_picture,attachments{media_type,media,subattachments{media}}";

  let nextUrl =
    `https://graph.facebook.com/v21.0/${pageId}/posts` +
    `?fields=${encodeURIComponent(fields)}&since=${sinceUnix}&limit=100&access_token=${encodeURIComponent(accessToken)}`;

  const posts = [];

  while (nextUrl) {
    const res = await fetch(nextUrl);
    const json = await res.json();
    if (!res.ok || json.error) {
      console.error("Facebook error:", json.error?.message || res.status);
      break;
    }

    for (const p of json.data || []) {
      if (p.created_time && new Date(p.created_time) < sinceDate) continue;

      const att = p.attachments?.data?.[0];
      const subs = att?.subattachments?.data || [];
      const remoteCollage = subs.map((s) => s.media?.image?.src).filter(Boolean);
      const remoteSingle = att?.media?.image?.src || p.full_picture || null;
      const isVideo = att?.media_type === "video";
      const safeId = String(p.id).replace(/[^a-zA-Z0-9_-]/g, "_");

      let localImages = null;
      let localImage = null;

      if (remoteCollage.length > 1) {
        const downloaded = [];
        for (let i = 0; i < Math.min(4, remoteCollage.length); i++) {
          const saved = await downloadImage(remoteCollage[i], "images/posts/fb", `${safeId}_${i}`);
          if (saved) downloaded.push(saved);
        }
        if (downloaded.length > 1) localImages = downloaded;
        else if (downloaded.length === 1) localImage = downloaded[0];
      } else {
        const src = remoteCollage[0] || remoteSingle;
        localImage = await downloadImage(src, "images/posts/fb", safeId);
      }

      if (!localImage && !localImages) continue;

      posts.push({
        url: p.permalink_url,
        title: cleanCaption(p.message || p.story, "Facebook Post"),
        date: formatDateTag(p.created_time),
        images: localImages,
        extraCount: remoteCollage.length > 4 ? remoteCollage.length - 4 : 0,
        image: localImage,
        isVideo,
        tags: [localImages ? "Collage" : isVideo ? "Video" : "Post"],
      });
    }

    nextUrl = json.paging?.next || null;
  }

  console.log(`Synced ${posts.length} Facebook posts.`);
  return posts;
}

/* ---------------- INSTAGRAM (all posts) ---------------- */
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
      const safeId = String(p.id).replace(/[^a-zA-Z0-9_-]/g, "_");
      const remoteChildren = (p.children?.data || [])
        .map((c) => (c.media_type === "VIDEO" ? c.thumbnail_url : c.media_url))
        .filter(Boolean);
      const remoteSingle = isVideo ? p.thumbnail_url : p.media_url;

      let localImages = null;
      let localImage = null;

      if (remoteChildren.length > 1) {
        const downloaded = [];
        for (let i = 0; i < Math.min(4, remoteChildren.length); i++) {
          const saved = await downloadImage(remoteChildren[i], "images/posts/ig", `${safeId}_${i}`);
          if (saved) downloaded.push(saved);
        }
        if (downloaded.length > 1) localImages = downloaded;
        else if (downloaded.length === 1) localImage = downloaded[0];
      } else {
        const src = remoteChildren[0] || remoteSingle;
        localImage = await downloadImage(src, "images/posts/ig", safeId);
      }

      if (!localImage && !localImages) continue;

      posts.push({
        url: p.permalink,
        title: cleanCaption(p.caption, "Instagram Post"),
        date: formatDateTag(p.timestamp),
        images: localImages,
        extraCount: remoteChildren.length > 4 ? remoteChildren.length - 4 : 0,
        image: localImage,
        isVideo,
        tags: [localImages ? "Carousel" : isVideo ? "Reel" : "Post"],
      });
    }

    nextUrl = json.paging?.next || null;
  }

  console.log(`Synced ${posts.length} Instagram posts.`);
  return posts;
}

/* ---------------- TIKTOK (all listed videos) ---------------- */
async function syncTikTok() {
  const posts = [];
  let usedTikwm = false;

  for (const item of TIKTOK_POSTS) {
    const cleanUrl = item.url.split("?")[0];
    const vidId = cleanUrl.split("/").pop() || String(posts.length);
    let title = item.title || "TikTok Video";
    let remoteImg = null;
    let remoteImgs = null;
    let isVideo = true;

    try {
      const res = await fetch(`https://www.tiktok.com/oembed?url=${encodeURIComponent(cleanUrl)}`);
      if (res.ok) {
        const data = await res.json();
        remoteImg = data.thumbnail_url || null;
        title = item.title || cleanCaption(data.title, "TikTok Video");
      }
    } catch {
      // Fallback below
    }

    if (!remoteImg) {
      if (usedTikwm) await sleep(1200);
      usedTikwm = true;
      try {
        const res = await fetch(`https://www.tikwm.com/api/?url=${encodeURIComponent(cleanUrl)}`);
        if (res.ok) {
          const d = (await res.json())?.data;
          if (d) {
            title = item.title || cleanCaption(d.title, "TikTok Video");
            if (Array.isArray(d.images) && d.images.length > 1) {
              remoteImgs = d.images.slice(0, 4);
              isVideo = false;
            } else {
              remoteImg = d.cover || d.origin_cover || null;
            }
          }
        }
      } catch {
        // Skip if unreachable
      }
    }

    let localImages = null;
    let localImage = null;

    if (remoteImgs?.length > 1) {
      const downloaded = [];
      for (let i = 0; i < remoteImgs.length; i++) {
        const saved = await downloadImage(remoteImgs[i], "images/posts/tt", `${vidId}_${i}`);
        if (saved) downloaded.push(saved);
      }
      if (downloaded.length > 1) localImages = downloaded;
      else if (downloaded.length === 1) localImage = downloaded[0];
    } else if (remoteImg) {
      localImage = await downloadImage(remoteImg, "images/posts/tt", vidId);
    }

    if (!localImage && !localImages) continue;

    posts.push({
      url: cleanUrl,
      title,
      date: item.date || "",
      images: localImages,
      extraCount: 0,
      image: localImage,
      isVideo,
      tags: [localImages ? "Collage" : "Video"],
    });
  }

  console.log(`Synced ${posts.length} TikTok posts.`);
  return posts;
}

/* ---------------- RUN ALL & WRITE data/socials.json ---------------- */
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