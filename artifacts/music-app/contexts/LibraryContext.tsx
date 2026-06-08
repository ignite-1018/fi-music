import AsyncStorage from "@react-native-async-storage/async-storage";
import * as FileSystem from "expo-file-system";
import * as Haptics from "expo-haptics";
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import type { SpotifyTrack } from "@workspace/api-client-react";

export interface DownloadedTrack {
  track: SpotifyTrack;
  localUri: string;
  downloadedAt: string;
}

interface LibraryContextType {
  likedTracks: SpotifyTrack[];
  downloadedTracks: DownloadedTrack[];
  isLiked: (id: string) => boolean;
  toggleLike: (track: SpotifyTrack) => void;
  isDownloaded: (id: string) => boolean;
  downloadProgress: Record<string, number>;
  downloadTrack: (track: SpotifyTrack) => Promise<void>;
  deleteDownload: (id: string) => Promise<void>;
}

const LibraryContext = createContext<LibraryContextType | null>(null);

const LIKED_KEY = "liked_tracks_v1";
const DOWNLOADS_KEY = "downloaded_tracks_v1";
const DOWNLOAD_DIR = (FileSystem.documentDirectory ?? "") + "music_downloads/";

export function LibraryProvider({ children }: { children: React.ReactNode }) {
  const [likedTracks, setLikedTracks] = useState<SpotifyTrack[]>([]);
  const [downloadedTracks, setDownloadedTracks] = useState<DownloadedTrack[]>([]);
  const [downloadProgress, setDownloadProgress] = useState<Record<string, number>>({});

  useEffect(() => {
    AsyncStorage.getItem(LIKED_KEY)
      .then((v) => v && setLikedTracks(JSON.parse(v) as SpotifyTrack[]))
      .catch(() => null);
    AsyncStorage.getItem(DOWNLOADS_KEY)
      .then((v) => v && setDownloadedTracks(JSON.parse(v) as DownloadedTrack[]))
      .catch(() => null);
  }, []);

  const isLiked = useCallback(
    (id: string) => likedTracks.some((t) => t.id === id),
    [likedTracks]
  );

  const toggleLike = useCallback(
    (track: SpotifyTrack) => {
      setLikedTracks((prev) => {
        const exists = prev.some((t) => t.id === track.id);
        const next = exists ? prev.filter((t) => t.id !== track.id) : [track, ...prev];
        AsyncStorage.setItem(LIKED_KEY, JSON.stringify(next)).catch(() => null);
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => null);
        return next;
      });
    },
    []
  );

  const isDownloaded = useCallback(
    (id: string) => downloadedTracks.some((d) => d.track.id === id),
    [downloadedTracks]
  );

  const downloadTrack = useCallback(
    async (track: SpotifyTrack) => {
      if (isDownloaded(track.id)) return;

      try {
        const artist = track.artists[0]?.name ?? "";
        const q = encodeURIComponent(`${track.name} ${artist} official audio`);
        const domain = process.env["EXPO_PUBLIC_DOMAIN"];
        const base = domain ? `https://${domain}` : "";
        const res = await fetch(`${base}/api/youtube/stream?query=${q}`);
        if (!res.ok) throw new Error("Stream fetch failed");
        const { streamUrl } = (await res.json()) as { streamUrl: string };

        await FileSystem.makeDirectoryAsync(DOWNLOAD_DIR, { intermediates: true }).catch(() => null);
        const fileUri = DOWNLOAD_DIR + `${track.id}.mp3`;

        setDownloadProgress((p) => ({ ...p, [track.id]: 0 }));

        const callback = (progress: FileSystem.DownloadProgressData) => {
          const pct = progress.totalBytesWritten / (progress.totalBytesExpectedToWrite || 1);
          setDownloadProgress((p) => ({ ...p, [track.id]: pct }));
        };

        const downloadResumable = FileSystem.createDownloadResumable(streamUrl, fileUri, {}, callback);
        const result = await downloadResumable.downloadAsync();
        if (!result?.uri) throw new Error("Download failed");

        const downloaded: DownloadedTrack = {
          track,
          localUri: result.uri,
          downloadedAt: new Date().toISOString(),
        };

        setDownloadedTracks((prev) => {
          const next = [downloaded, ...prev];
          AsyncStorage.setItem(DOWNLOADS_KEY, JSON.stringify(next)).catch(() => null);
          return next;
        });
        setDownloadProgress((p) => {
          const next = { ...p };
          delete next[track.id];
          return next;
        });
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => null);
      } catch (err) {
        setDownloadProgress((p) => {
          const next = { ...p };
          delete next[track.id];
          return next;
        });
        throw err;
      }
    },
    [isDownloaded]
  );

  const deleteDownload = useCallback(
    async (id: string) => {
      const entry = downloadedTracks.find((d) => d.track.id === id);
      if (entry) {
        await FileSystem.deleteAsync(entry.localUri, { idempotent: true }).catch(() => null);
      }
      setDownloadedTracks((prev) => {
        const next = prev.filter((d) => d.track.id !== id);
        AsyncStorage.setItem(DOWNLOADS_KEY, JSON.stringify(next)).catch(() => null);
        return next;
      });
    },
    [downloadedTracks]
  );

  return (
    <LibraryContext.Provider
      value={{
        likedTracks,
        downloadedTracks,
        isLiked,
        toggleLike,
        isDownloaded,
        downloadProgress,
        downloadTrack,
        deleteDownload,
      }}
    >
      {children}
    </LibraryContext.Provider>
  );
}

export function useLibrary() {
  const ctx = useContext(LibraryContext);
  if (!ctx) throw new Error("useLibrary must be used within LibraryProvider");
  return ctx;
}
