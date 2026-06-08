import { Audio, type AVPlaybackStatus } from "expo-av";
import * as Haptics from "expo-haptics";
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import type { SpotifyTrack } from "@workspace/api-client-react";

interface PlayerContextType {
  currentTrack: SpotifyTrack | null;
  queue: SpotifyTrack[];
  isPlaying: boolean;
  isLoading: boolean;
  position: number;
  duration: number;
  play: (track: SpotifyTrack, queue?: SpotifyTrack[]) => Promise<void>;
  pause: () => Promise<void>;
  resume: () => Promise<void>;
  next: () => Promise<void>;
  prev: () => Promise<void>;
  seekTo: (ms: number) => Promise<void>;
  addToQueue: (track: SpotifyTrack) => void;
  playFromUri: (track: SpotifyTrack, uri: string) => Promise<void>;
}

const PlayerContext = createContext<PlayerContextType | null>(null);

export function PlayerProvider({ children }: { children: React.ReactNode }) {
  const [currentTrack, setCurrentTrack] = useState<SpotifyTrack | null>(null);
  const [queue, setQueue] = useState<SpotifyTrack[]>([]);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [position, setPosition] = useState(0);
  const [duration, setDuration] = useState(0);
  const soundRef = useRef<Audio.Sound | null>(null);
  const queueRef = useRef<SpotifyTrack[]>([]);
  const currentTrackRef = useRef<SpotifyTrack | null>(null);

  useEffect(() => {
    Audio.setAudioModeAsync({
      allowsRecordingIOS: false,
      staysActiveInBackground: true,
      playsInSilentModeIOS: true,
      shouldDuckAndroid: true,
      playThroughEarpieceAndroid: false,
    }).catch(() => null);
  }, []);

  const unloadSound = useCallback(async () => {
    if (soundRef.current) {
      await soundRef.current.unloadAsync().catch(() => null);
      soundRef.current = null;
    }
  }, []);

  const loadAndPlay = useCallback(
    async (uri: string, track: SpotifyTrack) => {
      await unloadSound();
      setIsLoading(true);
      setCurrentTrack(track);
      currentTrackRef.current = track;
      setPosition(0);
      setDuration(0);

      const { sound } = await Audio.Sound.createAsync(
        { uri },
        { shouldPlay: true, progressUpdateIntervalMillis: 500 },
        (status: AVPlaybackStatus) => {
          if (!status.isLoaded) return;
          setPosition(status.positionMillis ?? 0);
          setDuration(status.durationMillis ?? 0);
          setIsPlaying(status.isPlaying);
          if (status.didJustFinish) {
            const nextQ = [...queueRef.current];
            if (nextQ.length > 0) {
              const next = nextQ.shift()!;
              queueRef.current = nextQ;
              setQueue([...nextQ]);
              playTrack(next).catch(() => null);
            } else {
              setIsPlaying(false);
            }
          }
        }
      );
      soundRef.current = sound;
      setIsLoading(false);
      setIsPlaying(true);
    },
    [unloadSound]
  );

  const getStreamUrl = useCallback(
    async (track: SpotifyTrack): Promise<string> => {
      const artist = track.artists[0]?.name ?? "";
      const q = encodeURIComponent(`${track.name} ${artist} official audio`);
      const domain = process.env["EXPO_PUBLIC_DOMAIN"];
      const base = domain ? `https://${domain}` : "";
      const res = await fetch(`${base}/api/youtube/stream?query=${q}`);
      if (!res.ok) throw new Error("Stream fetch failed");
      const data = (await res.json()) as { streamUrl: string };
      return data.streamUrl;
    },
    []
  );

  const playTrack = useCallback(
    async (track: SpotifyTrack) => {
      const uri = await getStreamUrl(track);
      await loadAndPlay(uri, track);
    },
    [getStreamUrl, loadAndPlay]
  );

  const play = useCallback(
    async (track: SpotifyTrack, newQueue: SpotifyTrack[] = []) => {
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      queueRef.current = newQueue;
      setQueue(newQueue);
      await playTrack(track);
    },
    [playTrack]
  );

  const playFromUri = useCallback(
    async (track: SpotifyTrack, uri: string) => {
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      await loadAndPlay(uri, track);
    },
    [loadAndPlay]
  );

  const pause = useCallback(async () => {
    await soundRef.current?.pauseAsync();
    setIsPlaying(false);
  }, []);

  const resume = useCallback(async () => {
    await soundRef.current?.playAsync();
    setIsPlaying(true);
  }, []);

  const next = useCallback(async () => {
    const nextQ = [...queueRef.current];
    if (nextQ.length === 0) return;
    const next = nextQ.shift()!;
    queueRef.current = nextQ;
    setQueue([...nextQ]);
    await playTrack(next);
  }, [playTrack]);

  const prev = useCallback(async () => {
    if (soundRef.current) {
      await soundRef.current.setPositionAsync(0);
    }
  }, []);

  const seekTo = useCallback(async (ms: number) => {
    await soundRef.current?.setPositionAsync(ms);
  }, []);

  const addToQueue = useCallback((track: SpotifyTrack) => {
    queueRef.current = [...queueRef.current, track];
    setQueue([...queueRef.current]);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => null);
  }, []);

  useEffect(() => {
    return () => {
      unloadSound().catch(() => null);
    };
  }, [unloadSound]);

  return (
    <PlayerContext.Provider
      value={{
        currentTrack,
        queue,
        isPlaying,
        isLoading,
        position,
        duration,
        play,
        pause,
        resume,
        next,
        prev,
        seekTo,
        addToQueue,
        playFromUri,
      }}
    >
      {children}
    </PlayerContext.Provider>
  );
}

export function usePlayer() {
  const ctx = useContext(PlayerContext);
  if (!ctx) throw new Error("usePlayer must be used within PlayerProvider");
  return ctx;
}
