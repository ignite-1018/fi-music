import { Router } from "express";
import { createRequire } from "module";
import ytdl from "@distube/ytdl-core";

const require = createRequire(import.meta.url);

const router = Router();

interface YtsrVideo {
  type: string;
  id: string;
  title: string;
  duration: string | null;
}

interface YtsrResult {
  items: YtsrVideo[];
}

async function searchYoutube(query: string): Promise<YtsrVideo | null> {
  try {
    const ytsr = require("ytsr") as (q: string, opts: { limit: number }) => Promise<YtsrResult>;
    const results = await ytsr(query, { limit: 5 });
    const videos = results.items.filter((item) => item.type === "video");
    return videos[0] ?? null;
  } catch {
    return null;
  }
}

function parseDuration(dur: string | null): number {
  if (!dur) return 0;
  const parts = dur.split(":").map(Number);
  if (parts.length === 2) return (parts[0]! * 60 + parts[1]!) * 1000;
  if (parts.length === 3) return (parts[0]! * 3600 + parts[1]! * 60 + parts[2]!) * 1000;
  return 0;
}

router.get("/youtube/stream", async (req, res) => {
  try {
    const query = req.query["query"] as string;
    if (!query) return res.status(400).json({ error: "query is required" });

    const video = await searchYoutube(query);
    if (!video) return res.status(404).json({ error: "No video found" });

    const videoUrl = `https://www.youtube.com/watch?v=${video.id}`;

    const info = await ytdl.getInfo(videoUrl);
    const format = ytdl.chooseFormat(info.formats, {
      quality: "highestaudio",
      filter: "audioonly",
    });

    if (!format?.url) {
      return res.status(404).json({ error: "No audio format available" });
    }

    return res.json({
      streamUrl: format.url,
      videoId: video.id,
      title: video.title,
      duration: parseDuration(video.duration),
    });
  } catch (err) {
    req.log.error({ err }, "YouTube stream error");
    return res.status(500).json({ error: "Stream fetch failed" });
  }
});

export default router;
