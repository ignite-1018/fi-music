import { Router } from "express";

const router = Router();

interface YouTubeClient {
  accessToken: string;
}

async function getYouTubeClient(): Promise<YouTubeClient | null> {
  try {
    const hostname = process.env["REPLIT_CONNECTORS_HOSTNAME"];
    const identity = process.env["REPL_IDENTITY"];
    const connectionId = process.env["YOUTUBE_CONNECTION_ID"];
    if (!hostname || !identity || !connectionId) return null;

    const resp = await fetch(
      `https://${hostname}/api/v2/connection/${connectionId}/credentials`,
      { headers: { Authorization: `Bearer ${identity}` } }
    );
    if (!resp.ok) return null;
    const data = (await resp.json()) as { access_token?: string };
    if (!data.access_token) return null;
    return { accessToken: data.access_token };
  } catch {
    return null;
  }
}

async function ytFetch<T>(path: string, token: string): Promise<T> {
  const resp = await fetch(`https://www.googleapis.com/youtube/v3${path}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!resp.ok) {
    const err = await resp.text();
    throw new Error(`YouTube API error ${resp.status}: ${err}`);
  }
  return resp.json() as Promise<T>;
}

interface YTPlaylistItem {
  id: string;
  snippet: {
    title: string;
    description: string;
    thumbnails?: { medium?: { url: string }; default?: { url: string } };
    resourceId?: { videoId: string };
    videoOwnerChannelTitle?: string;
  };
  contentDetails?: { itemCount?: number; videoId?: string };
  status?: { privacyStatus?: string };
}

interface YTPlaylistListResponse {
  items?: YTPlaylistItem[];
}

interface YTPlaylistItemsResponse {
  items?: YTPlaylistItem[];
}

interface GoogleUserInfo {
  name: string;
  email: string;
  picture: string;
}

router.get("/account/status", async (req, res) => {
  try {
    const client = await getYouTubeClient();
    if (!client) {
      return res.json({ connected: false });
    }

    const userResp = await fetch("https://www.googleapis.com/oauth2/v2/userinfo", {
      headers: { Authorization: `Bearer ${client.accessToken}` },
    }).catch(() => null);
    const userInfo: GoogleUserInfo | null =
      userResp?.ok ? ((await userResp.json()) as GoogleUserInfo) : null;

    if (!userInfo) {
      return res.json({ connected: false });
    }

    return res.json({
      connected: true,
      profile: {
        name: userInfo.name,
        email: userInfo.email,
        picture: userInfo.picture,
      },
    });
  } catch (err) {
    req.log.error({ err }, "Account status error");
    return res.json({ connected: false });
  }
});

router.get("/account/playlists", async (req, res) => {
  try {
    const client = await getYouTubeClient();
    if (!client) return res.status(401).json({ error: "Not connected" });

    const data = await ytFetch<YTPlaylistListResponse>(
      `/playlists?part=snippet,contentDetails,status&mine=true&maxResults=50`,
      client.accessToken
    );

    const playlists = (data.items ?? []).map((item) => ({
      id: item.id,
      title: item.snippet.title,
      description: item.snippet.description ?? "",
      thumbnail:
        item.snippet.thumbnails?.medium?.url ??
        item.snippet.thumbnails?.default?.url ??
        "",
      itemCount: item.contentDetails?.itemCount ?? 0,
      privacy: item.status?.privacyStatus ?? "public",
    }));

    return res.json({ playlists });
  } catch (err) {
    req.log.error({ err }, "Account playlists error");
    return res.status(500).json({ error: "Failed to fetch playlists" });
  }
});

router.get("/account/playlist-tracks", async (req, res) => {
  try {
    const client = await getYouTubeClient();
    if (!client) return res.status(401).json({ error: "Not connected" });

    const playlistId = req.query["playlistId"] as string;
    if (!playlistId) return res.status(400).json({ error: "playlistId is required" });

    const data = await ytFetch<YTPlaylistItemsResponse>(
      `/playlistItems?part=snippet,contentDetails&playlistId=${encodeURIComponent(playlistId)}&maxResults=50`,
      client.accessToken
    );

    const tracks = (data.items ?? [])
      .filter((item) => item.snippet.resourceId?.videoId)
      .map((item) => {
        const videoId = item.snippet.resourceId!.videoId!;
        return {
          id: videoId,
          name: item.snippet.title,
          artist: item.snippet.videoOwnerChannelTitle ?? "Unknown",
          thumbnail:
            item.snippet.thumbnails?.medium?.url ??
            item.snippet.thumbnails?.default?.url ??
            `https://i.ytimg.com/vi/${videoId}/mqdefault.jpg`,
          durationMs: 0,
        };
      });

    return res.json({ title: "Playlist", tracks });
  } catch (err) {
    req.log.error({ err }, "Playlist tracks error");
    return res.status(500).json({ error: "Failed to fetch playlist tracks" });
  }
});

router.get("/account/recommendations", async (req, res) => {
  try {
    const client = await getYouTubeClient();
    if (!client) return res.status(401).json({ error: "Not connected" });

    const likedData = await ytFetch<YTPlaylistItemsResponse>(
      `/playlistItems?part=snippet,contentDetails&playlistId=LL&maxResults=30`,
      client.accessToken
    ).catch(() => ({ items: [] as YTPlaylistItem[] }));

    const tracks = (likedData.items ?? [])
      .filter((item) => item.snippet.resourceId?.videoId)
      .map((item) => {
        const videoId = item.snippet.resourceId!.videoId!;
        return {
          id: videoId,
          name: item.snippet.title,
          artist: item.snippet.videoOwnerChannelTitle ?? "Unknown",
          thumbnail:
            item.snippet.thumbnails?.medium?.url ??
            item.snippet.thumbnails?.default?.url ??
            `https://i.ytimg.com/vi/${videoId}/mqdefault.jpg`,
          durationMs: 0,
        };
      });

    return res.json({ tracks });
  } catch (err) {
    req.log.error({ err }, "Recommendations error");
    return res.status(500).json({ error: "Failed to fetch recommendations" });
  }
});

export default router;
