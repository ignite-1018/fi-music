import { Router } from "express";
import { createRequire } from "module";

const require = createRequire(import.meta.url);
const router = Router();

function parseDuration(dur: string | null | undefined): number {
  if (!dur) return 0;
  const parts = dur.split(":").map(Number);
  if (parts.length === 2) return ((parts[0] ?? 0) * 60 + (parts[1] ?? 0)) * 1000;
  if (parts.length === 3) return ((parts[0] ?? 0) * 3600 + (parts[1] ?? 0) * 60 + (parts[2] ?? 0)) * 1000;
  return 0;
}

function extractPlaylistId(url: string): string | null {
  try {
    const u = new URL(url);
    return u.searchParams.get("list");
  } catch {
    return null;
  }
}

interface YtsrVideo {
  type: string;
  id: string;
  title: string;
  duration: string | null;
  author?: { name: string };
  thumbnails?: Array<{ url: string }>;
  bestThumbnail?: { url: string };
}

interface YtsrResult {
  items: YtsrVideo[];
}

function mapYtsrVideo(v: YtsrVideo) {
  const thumb =
    v.bestThumbnail?.url ??
    v.thumbnails?.[0]?.url ??
    `https://i.ytimg.com/vi/${v.id}/mqdefault.jpg`;
  return {
    id: v.id,
    name: v.title,
    artist: v.author?.name ?? "Unknown",
    thumbnail: thumb,
    durationMs: parseDuration(v.duration),
  };
}

router.get("/youtube/search", async (req, res) => {
  try {
    const q = req.query["q"] as string;
    const limit = Math.min(parseInt((req.query["limit"] as string) || "20", 10), 50);
    if (!q) return res.status(400).json({ error: "q is required" });

    const ytsr = require("ytsr") as (
      query: string,
      opts: { limit: number }
    ) => Promise<YtsrResult>;
    const results = await ytsr(`${q} music`, { limit: limit + 5 });
    const tracks = results.items
      .filter((item) => item.type === "video")
      .slice(0, limit)
      .map(mapYtsrVideo);

    return res.json({ tracks });
  } catch (err) {
    req.log.error({ err }, "YouTube search error");
    return res.status(500).json({ error: "Search failed" });
  }
});

router.get("/youtube/trending", async (req, res) => {
  try {
    const ytsr = require("ytsr") as (
      query: string,
      opts: { limit: number }
    ) => Promise<YtsrResult>;
    const results = await ytsr("top hits 2025 music", { limit: 30 });
    const tracks = results.items
      .filter((item) => item.type === "video")
      .slice(0, 20)
      .map(mapYtsrVideo);

    return res.json({ tracks });
  } catch (err) {
    req.log.error({ err }, "YouTube trending error");
    return res.status(500).json({ error: "Trending fetch failed" });
  }
});

router.get("/youtube/playlist", async (req, res) => {
  try {
    const url = req.query["url"] as string;
    if (!url) return res.status(400).json({ error: "url is required" });

    const listId = extractPlaylistId(url);
    if (!listId) {
      return res.status(400).json({
        error:
          "No playlist ID found. Use a YouTube playlist URL containing ?list=...",
      });
    }

    const ytpl = require("ytpl") as (
      id: string,
      opts: { limit: number }
    ) => Promise<{
      title: string;
      items: Array<{
        id: string;
        title: string;
        duration: string | null;
        author?: { name: string };
        thumbnails?: Array<{ url: string }>;
        bestThumbnail?: { url: string };
      }>;
    }>;

    const playlist = await ytpl(listId, { limit: 100 });

    const tracks = playlist.items.map((item) => {
      const thumb =
        item.bestThumbnail?.url ??
        item.thumbnails?.[0]?.url ??
        `https://i.ytimg.com/vi/${item.id}/mqdefault.jpg`;
      return {
        id: item.id,
        name: item.title,
        artist: item.author?.name ?? "Unknown",
        thumbnail: thumb,
        durationMs: parseDuration(item.duration),
      };
    });

    return res.json({ title: playlist.title, tracks });
  } catch (err) {
    req.log.error({ err }, "YouTube playlist error");
    return res
      .status(500)
      .json({ error: "Failed to fetch playlist. Make sure it is public." });
  }
});

router.get("/youtube/lyrics", async (req, res) => {
  try {
    const artist = req.query["artist"] as string;
    const title = req.query["title"] as string;
    if (!artist || !title)
      return res.status(400).json({ error: "artist and title are required" });

    const cleanTitle = title.replace(/\(.*?\)|\[.*?\]/g, "").trim();
    const url = `https://api.lyrics.ovh/v1/${encodeURIComponent(artist)}/${encodeURIComponent(cleanTitle)}`;
    const response = await fetch(url, { signal: AbortSignal.timeout(8000) });

    if (!response.ok) {
      return res.status(404).json({ error: "Lyrics not found" });
    }

    const data = (await response.json()) as { lyrics?: string; error?: string };
    if (data.error || !data.lyrics) {
      return res.status(404).json({ error: "Lyrics not found" });
    }

    return res.json({ lyrics: data.lyrics.trim() });
  } catch (err) {
    req.log.error({ err }, "Lyrics fetch error");
    return res.status(500).json({ error: "Failed to fetch lyrics" });
  }
});

router.get("/youtube/stream", async (req, res) => {
  const videoId = req.query["videoId"] as string;
  if (!videoId) return res.status(400).json({ error: "videoId is required" });

  if (!/^[A-Za-z0-9_-]{1,20}$/.test(videoId)) {
    return res.status(400).json({ error: "Invalid videoId" });
  }

  try {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const ytdl = require("@distube/ytdl-core") as any;
    const url = `https://www.youtube.com/watch?v=${videoId}`;

    const info = await ytdl.getInfo(url);
    const formats: Array<{ itag: number; mimeType?: string; audioQuality?: string; audioBitrate?: number; hasVideo: boolean; hasAudio: boolean }> =
      info.formats;

    // Prefer audio-only m4a/aac first, then any audio-only, then best
    const audioFormat =
      formats.find(
        (f) =>
          !f.hasVideo &&
          f.hasAudio &&
          (f.mimeType?.includes("audio/mp4") || f.mimeType?.includes("audio/webm"))
      ) ??
      formats.find((f) => !f.hasVideo && f.hasAudio) ??
      ytdl.chooseFormat(formats, { quality: "highestaudio" });

    const mimeType =
      audioFormat?.mimeType?.split(";")[0] ?? "audio/mp4";

    res.setHeader("Content-Type", mimeType);
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Cache-Control", "no-cache");

    const stream = ytdl(url, { format: audioFormat });

    stream.on("error", (err: Error) => {
      req.log.error({ err }, "ytdl stream error");
      if (!res.headersSent) res.status(500).json({ error: "Stream failed" });
      else res.end();
    });

    req.on("close", () => stream.destroy());

    stream.pipe(res);
  } catch (err) {
    req.log.error({ err }, "ytdl stream setup error");
    if (!res.headersSent) res.status(500).json({ error: "Stream failed" });
    else res.end();
  }
});

export default router;
