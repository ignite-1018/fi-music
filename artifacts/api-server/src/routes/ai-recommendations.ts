import { Router } from "express";
import OpenAI from "openai";
import { createRequire } from "module";

const require = createRequire(import.meta.url);
const router = Router();

let _openai: OpenAI | null = null;
function getOpenAI(): OpenAI {
  if (!_openai) {
    const apiKey = process.env["OPENAI_API_KEY"];
    if (!apiKey) throw new Error("OPENAI_API_KEY is not set");
    _openai = new OpenAI({ apiKey });
  }
  return _openai;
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

function parseDuration(dur: string | null | undefined): number {
  if (!dur) return 0;
  const parts = dur.split(":").map(Number);
  if (parts.length === 2) return ((parts[0] ?? 0) * 60 + (parts[1] ?? 0)) * 1000;
  if (parts.length === 3)
    return ((parts[0] ?? 0) * 3600 + (parts[1] ?? 0) * 60 + (parts[2] ?? 0)) * 1000;
  return 0;
}

function mapVideo(v: YtsrVideo) {
  return {
    id: v.id,
    name: v.title,
    artist: v.author?.name ?? "Unknown",
    thumbnail:
      v.bestThumbnail?.url ??
      v.thumbnails?.[0]?.url ??
      `https://i.ytimg.com/vi/${v.id}/mqdefault.jpg`,
    durationMs: parseDuration(v.duration),
  };
}

async function searchOne(query: string) {
  const ytsr = require("ytsr") as (q: string, opts: { limit: number }) => Promise<YtsrResult>;
  try {
    const res = await ytsr(query, { limit: 5 });
    const video = res.items.find((i) => i.type === "video");
    return video ? mapVideo(video) : null;
  } catch {
    return null;
  }
}

// POST /api/ai/recommendations
// Body: { history: [{name, artist}], currentTrack?: {name, artist}, mood?: string, genres?: string[] }
router.post("/ai/recommendations", async (req, res) => {
  try {
    const { history = [], currentTrack, mood, genres = [] } = req.body as {
      history?: Array<{ name: string; artist: string }>;
      currentTrack?: { name: string; artist: string };
      mood?: string;
      genres?: string[];
    };

    const historyText =
      history.length > 0
        ? history
            .slice(-15)
            .map((t) => `"${t.name}" by ${t.artist}`)
            .join(", ")
        : "no history yet";

    const nowPlaying = currentTrack
      ? `Currently playing: "${currentTrack.name}" by ${currentTrack.artist}.`
      : "";

    const moodText = mood ? `User's current mood/vibe: ${mood}.` : "";
    const genreText = genres.length > 0 ? `Preferred genres: ${genres.join(", ")}.` : "";

    const systemPrompt = `You are an expert music curator with encyclopedic knowledge of music across all genres, eras, and cultures. Your recommendations are more personalised, diverse and accurate than Spotify or YouTube Music. You deeply understand music theory, sonic similarities, emotional resonance, BPM, key signatures, and cultural context. You find hidden gems, cross-genre connections, and perfect mood matches.`;

    const userPrompt = `Based on this listener's profile, recommend exactly 12 songs they will love.

Recent listening history: ${historyText}.
${nowPlaying}
${moodText}
${genreText}

Rules:
- Mix well-known tracks with hidden gems and deep cuts
- Vary the tempo, energy, and sub-genre while staying cohesive
- Include songs from different decades if it fits
- Avoid repeating any songs already in the history
- Each track must be findable on YouTube
- Return ONLY valid JSON, no explanation

Format (strict JSON array, no markdown):
[
  {"title": "Song Title", "artist": "Artist Name", "reason": "one short sentence why this fits"},
  ...
]`;

    const completion = await getOpenAI().chat.completions.create({
      model: "gpt-4o-mini",
      max_tokens: 1500,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
      response_format: { type: "json_object" },
    });

    const raw = completion.choices[0]?.message?.content ?? "{}";

    let suggestions: Array<{ title: string; artist: string; reason: string }> = [];
    try {
      const parsed = JSON.parse(raw) as unknown;
      if (Array.isArray(parsed)) {
        suggestions = parsed as typeof suggestions;
      } else if (parsed && typeof parsed === "object") {
        const obj = parsed as Record<string, unknown>;
        const first = Object.values(obj)[0];
        if (Array.isArray(first)) suggestions = first as typeof suggestions;
      }
    } catch {
      return res.status(500).json({ error: "AI returned invalid JSON" });
    }

    // Search YouTube for each suggestion in parallel (capped at 12)
    const searchResults = await Promise.all(
      suggestions.slice(0, 12).map(async (s) => {
        const track = await searchOne(`${s.title} ${s.artist} official audio`);
        if (!track) return null;
        return { ...track, reason: s.reason ?? "" };
      })
    );

    const tracks = searchResults.filter(Boolean);
    return res.json({ tracks });
  } catch (err) {
    req.log.error({ err }, "AI recommendations error");
    return res.status(500).json({ error: "Recommendation failed" });
  }
});

// POST /api/ai/vibe-playlist
// Body: { vibe: string }  — generates a themed playlist from a one-word/phrase vibe
router.post("/ai/vibe-playlist", async (req, res) => {
  try {
    const { vibe } = req.body as { vibe?: string };
    if (!vibe) return res.status(400).json({ error: "vibe is required" });

    const completion = await getOpenAI().chat.completions.create({
      model: "gpt-4o-mini",
      max_tokens: 1200,
      messages: [
        {
          role: "system",
          content:
            "You are a world-class music curator. You create perfect themed playlists with impeccable taste. Return only valid JSON.",
        },
        {
          role: "user",
          content: `Create a 10-song playlist for the vibe: "${vibe}".
Mix iconic tracks with hidden gems. Include diverse eras and sub-genres.
Return ONLY a JSON object:
{"playlistName": "Creative name for this vibe", "description": "One evocative sentence", "tracks": [{"title":"...","artist":"..."},...]}`
        },
      ],
      response_format: { type: "json_object" },
    });

    const raw = completion.choices[0]?.message?.content ?? "{}";
    const parsed = JSON.parse(raw) as {
      playlistName?: string;
      description?: string;
      tracks?: Array<{ title: string; artist: string }>;
    };

    const suggestions = parsed.tracks ?? [];
    const searchResults = await Promise.all(
      suggestions.slice(0, 10).map(async (s) => {
        return searchOne(`${s.title} ${s.artist} official audio`);
      })
    );

    const tracks = searchResults.filter(Boolean);
    return res.json({
      playlistName: parsed.playlistName ?? vibe,
      description: parsed.description ?? "",
      tracks,
    });
  } catch (err) {
    req.log.error({ err }, "Vibe playlist error");
    return res.status(500).json({ error: "Vibe playlist failed" });
  }
});

// POST /api/ai/similar
// Body: { name: string, artist: string }  — find songs similar to one track
router.post("/ai/similar", async (req, res) => {
  try {
    const { name, artist } = req.body as { name?: string; artist?: string };
    if (!name || !artist) return res.status(400).json({ error: "name and artist required" });

    const completion = await getOpenAI().chat.completions.create({
      model: "gpt-4o-mini",
      max_tokens: 900,
      messages: [
        {
          role: "system",
          content:
            "You are a music expert. Find songs with similar sonic DNA: matching tempo, mood, key, production style, and emotional feel. Return only valid JSON.",
        },
        {
          role: "user",
          content: `Find 8 songs with very similar sonic DNA to "${name}" by ${artist}. Include some well-known and some hidden gems.
Return ONLY a JSON array:
[{"title":"...","artist":"..."},...]`,
        },
      ],
      response_format: { type: "json_object" },
    });

    const raw = completion.choices[0]?.message?.content ?? "{}";
    let suggestions: Array<{ title: string; artist: string }> = [];
    const parsed = JSON.parse(raw) as unknown;
    if (Array.isArray(parsed)) {
      suggestions = parsed as typeof suggestions;
    } else if (parsed && typeof parsed === "object") {
      const obj = parsed as Record<string, unknown>;
      const first = Object.values(obj)[0];
      if (Array.isArray(first)) suggestions = first as typeof suggestions;
    }

    const searchResults = await Promise.all(
      suggestions.slice(0, 8).map(async (s) => searchOne(`${s.title} ${s.artist} official audio`))
    );

    const tracks = searchResults.filter(Boolean);
    return res.json({ tracks });
  } catch (err) {
    req.log.error({ err }, "Similar tracks error");
    return res.status(500).json({ error: "Similar tracks failed" });
  }
});

export default router;
