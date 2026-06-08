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

  const text = await res.text();
  if (!res.ok) throw new Error(`Spotify token error ${res.status}: ${text.slice(0, 200)}`);
  const data = JSON.parse(text) as { access_token: string; expires_in: number };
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
    const limit = parseInt((req.query["limit"] as string) || "20", 10);

    if (!q) return res.status(400).json({ error: "q is required" });

    const token = await getSpotifyToken();
    const url = `https://api.spotify.com/v1/search?q=${encodeURIComponent(q)}&type=track,album&limit=${limit}&market=US`;
    const r = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
    const text = await r.text();
    if (!r.ok) throw new Error(`Spotify search error ${r.status}: ${text.slice(0, 200)}`);
    const data = JSON.parse(text) as {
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

    const [newAlbumsRes, hotTracksRes] = await Promise.all([
      fetch("https://api.spotify.com/v1/search?q=tag%3Anew&type=album&limit=12&market=US", {
        headers: { Authorization: `Bearer ${token}` },
      }),
      fetch("https://api.spotify.com/v1/search?q=pop+hits&type=track&limit=20&market=US", {
        headers: { Authorization: `Bearer ${token}` },
      }),
    ]);

    const newAlbumsText = await newAlbumsRes.text();
    const hotTracksText = await hotTracksRes.text();

    const newAlbumsData = newAlbumsRes.ok ? (JSON.parse(newAlbumsText) as {
      albums?: { items: Array<Record<string, unknown>> };
    }) : { albums: { items: [] } };

    const hotTracksData = hotTracksRes.ok ? (JSON.parse(hotTracksText) as {
      tracks?: { items: Array<Record<string, unknown>> };
    }) : { tracks: { items: [] } };

    return res.json({
      newReleases: (newAlbumsData.albums?.items ?? []).map(mapAlbum),
      featuredTracks: (hotTracksData.tracks?.items ?? []).filter((t) => t["id"]).slice(0, 20).map(mapTrack),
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
    const r = await fetch(`https://api.spotify.com/v1/tracks/${id}?market=US`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const text = await r.text();
    if (!r.ok) return res.status(404).json({ error: "Track not found" });
    const data = JSON.parse(text) as Record<string, unknown>;
    return res.json(mapTrack(data));
  } catch (err) {
    req.log.error({ err }, "Spotify get track error");
    return res.status(500).json({ error: "Get track failed" });
  }
});

export default router;
