import { Router } from "express";

const router = Router();

let cachedToken: string | null = null;
let tokenExpiry = 0;

async function getSpotifyToken(): Promise<string> {
  if (cachedToken && Date.now() < tokenExpiry) return cachedToken;

  const clientId = process.env["SPOTIFY_CLIENT_ID"];
  const clientSecret = process.env["SPOTIFY_CLIENT_SECRET"];
  if (!clientId || !clientSecret) throw new Error("Spotify credentials not configured");

  const creds = Buffer.from(`${clientId}:${clientSecret}`).toString("base64");
  const res = await fetch("https://accounts.spotify.com/api/token", {
    method: "POST",
    headers: {
      Authorization: `Basic ${creds}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: "grant_type=client_credentials",
  });

  if (!res.ok) throw new Error(`Spotify token error: ${res.status}`);
  const data = (await res.json()) as { access_token: string; expires_in: number };
  cachedToken = data.access_token;
  tokenExpiry = Date.now() + (data.expires_in - 60) * 1000;
  return cachedToken;
}

function mapTrack(item: Record<string, unknown>) {
  const album = item["album"] as Record<string, unknown>;
  const artists = item["artists"] as Array<Record<string, unknown>>;
  return {
    id: item["id"],
    name: item["name"],
    artists: artists.map((a) => ({ id: a["id"], name: a["name"] })),
    album: {
      id: album["id"],
      name: album["name"],
      images: album["images"],
      releaseDate: album["release_date"],
      artists: (album["artists"] as Array<Record<string, unknown>>).map((a) => ({ id: a["id"], name: a["name"] })),
    },
    durationMs: item["duration_ms"],
    previewUrl: item["preview_url"] ?? null,
    explicit: item["explicit"],
  };
}

function mapAlbum(item: Record<string, unknown>) {
  return {
    id: item["id"],
    name: item["name"],
    images: item["images"],
    releaseDate: item["release_date"],
    artists: (item["artists"] as Array<Record<string, unknown>>).map((a) => ({ id: a["id"], name: a["name"] })),
  };
}

router.get("/spotify/search", async (req, res) => {
  try {
    const q = req.query["q"] as string;
    const type = (req.query["type"] as string) || "track";
    const limit = parseInt((req.query["limit"] as string) || "20", 10);

    if (!q) return res.status(400).json({ error: "q is required" });

    const token = await getSpotifyToken();
    const url = `https://api.spotify.com/v1/search?q=${encodeURIComponent(q)}&type=track,album&limit=${limit}`;
    const r = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
    if (!r.ok) throw new Error(`Spotify search error: ${r.status}`);

    const data = (await r.json()) as {
      tracks?: { items: Array<Record<string, unknown>> };
      albums?: { items: Array<Record<string, unknown>> };
    };

    return res.json({
      tracks: (data.tracks?.items ?? []).map(mapTrack),
      albums: (data.albums?.items ?? []).map(mapAlbum),
    });
  } catch (err) {
    req.log.error({ err }, "Spotify search error");
    return res.status(500).json({ error: "Search failed" });
  }
});

router.get("/spotify/featured", async (req, res) => {
  try {
    const token = await getSpotifyToken();

    const [releasesRes, searchRes] = await Promise.all([
      fetch("https://api.spotify.com/v1/browse/new-releases?limit=12", {
        headers: { Authorization: `Bearer ${token}` },
      }),
      fetch("https://api.spotify.com/v1/search?q=year%3A2025&type=track&limit=20&market=US", {
        headers: { Authorization: `Bearer ${token}` },
      }),
    ]);

    const releasesData = (await releasesRes.json()) as {
      albums?: { items: Array<Record<string, unknown>> };
    };

    let featuredTracks: unknown[] = [];
    if (searchRes.ok) {
      const searchData = (await searchRes.json()) as {
        tracks?: { items: Array<Record<string, unknown>> };
      };
      featuredTracks = (searchData.tracks?.items ?? [])
        .filter((t) => t["id"])
        .slice(0, 20)
        .map(mapTrack);
    }

    return res.json({
      newReleases: (releasesData.albums?.items ?? []).map(mapAlbum),
      featuredTracks,
    });
  } catch (err) {
    req.log.error({ err }, "Spotify featured error");
    return res.status(500).json({ error: "Featured fetch failed" });
  }
});

router.get("/spotify/track/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const token = await getSpotifyToken();
    const r = await fetch(`https://api.spotify.com/v1/tracks/${id}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!r.ok) return res.status(404).json({ error: "Track not found" });
    const data = (await r.json()) as Record<string, unknown>;
    return res.json(mapTrack(data));
  } catch (err) {
    req.log.error({ err }, "Spotify get track error");
    return res.status(500).json({ error: "Get track failed" });
  }
});

export default router;
