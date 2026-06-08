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
import type { YTTrack } from "@workspace/api-client-react";

interface PlayerContextType {
  currentTrack: YTTrack | null;
  queue: YTTrack[];
  isPlaying: boolean;
  isLoading: boolean;
  position: number;
  duration: number;
  play: (track: YTTrack, queue?: YTTrack[]) => Promise<void>;
  pause: () => Promise<void>;
  resume: () => Promise<void>;
  next: () => Promise<void>;
  prev: () => Promise<void>;
  seekTo: (ms: number) => Promise<void>;
  addToQueue: (track: YTTrack) => void;
  playFromUri: (track: YTTrack, uri: string) => Promise<void>;
}

const PlayerContext = createContext<PlayerContextType | null>(null);

export function PlayerProvider({ children }: { children: React.ReactNode }) {
  const [currentTrack, setCurrentTrack] = useState<YTTrack | null>(null);
  const [queue, setQueue] = useState<YTTrack[]>([]);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [position, setPosition] = useState(0);
  const [duration, setDuration] = useState(0);
  const soundRef = useRef<Audio.Sound | null>(null);
  const queueRef = useRef<YTTrack[]>([]);
  const currentTrackRef = useRef<YTTrack | null>(null);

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

  const playTrackRef = useRef<(track: YTTrack) => Promise<void>>(async () => {});

  const loadAndPlay = useCallback(
    async (uri: string, track: YTTrack) => {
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
              playTrackRef.current(next).catch(() => null);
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

  const getStreamUrl = useCallback(async (track: YTTrack): Promise<string> => {
    const domain = process.env["EXPO_PUBLIC_DOMAIN"];
    const base = domain ? `https://${domain}` : "";
    const res = await fetch(`${base}/api/youtube/stream?videoId=${encodeURIComponent(track.id)}`);
    if (!res.ok) throw new Error("Stream fetch failed");
    const data = (await res.json()) as { streamUrl: string };
    return data.streamUrl;
  }, []);

  const playTrack = useCallback(
    async (track: YTTrack) => {
      const uri = await getStreamUrl(track);
      await loadAndPlay(uri, track);
    },
    [getStreamUrl, loadAndPlay]
  );

  useEffect(() => {
    playTrackRef.current = playTrack;
  }, [playTrack]);

  const play = useCallback(
    async (track: YTTrack, newQueue: YTTrack[] = []) => {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => null);
      queueRef.current = newQueue;
      setQueue(newQueue);
      await playTrack(track);
    },
    [playTrack]
  );

  const playFromUri = useCallback(
    async (track: YTTrack, uri: string) => {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => null);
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
    const nextTrack = nextQ.shift()!;
    queueRef.current = nextQ;
    setQueue([...nextQ]);
    await playTrack(nextTrack);
  }, [playTrack]);

  const prev = useCallback(async () => {
    if (soundRef.current) {
      await soundRef.current.setPositionAsync(0);
    }
  }, []);

  const seekTo = useCallback(async (ms: number) => {
    await soundRef.current?.setPositionAsync(ms);
  }, []);

  const addToQueue = useCallback((track: YTTrack) => {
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
