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

export type RepeatMode = "off" | "one" | "all";

interface PlayerContextType {
  currentTrack: YTTrack | null;
  queue: YTTrack[];
  isPlaying: boolean;
  isLoading: boolean;
  position: number;
  duration: number;
  isShuffled: boolean;
  repeatMode: RepeatMode;
  sleepTimerEnd: number | null;
  play: (track: YTTrack, queue?: YTTrack[]) => Promise<void>;
  pause: () => Promise<void>;
  resume: () => Promise<void>;
  next: () => Promise<void>;
  prev: () => Promise<void>;
  seekTo: (ms: number) => Promise<void>;
  addToQueue: (track: YTTrack) => void;
  removeFromQueue: (index: number) => void;
  playFromUri: (track: YTTrack, uri: string) => Promise<void>;
  toggleShuffle: () => void;
  toggleRepeat: () => void;
  setSleepTimer: (minutes: number | null) => void;
}

const PlayerContext = createContext<PlayerContextType | null>(null);

function shuffleArray<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

export function PlayerProvider({ children }: { children: React.ReactNode }) {
  const [currentTrack, setCurrentTrack] = useState<YTTrack | null>(null);
  const [queue, setQueue] = useState<YTTrack[]>([]);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [position, setPosition] = useState(0);
  const [duration, setDuration] = useState(0);
  const [isShuffled, setIsShuffled] = useState(false);
  const [repeatMode, setRepeatMode] = useState<RepeatMode>("off");
  const [sleepTimerEnd, setSleepTimerEnd] = useState<number | null>(null);

  const soundRef = useRef<Audio.Sound | null>(null);
  const queueRef = useRef<YTTrack[]>([]);
  const currentTrackRef = useRef<YTTrack | null>(null);
  const repeatModeRef = useRef<RepeatMode>("off");
  const sleepTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    repeatModeRef.current = repeatMode;
  }, [repeatMode]);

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
            const mode = repeatModeRef.current;
            if (mode === "one") {
              playTrackRef.current(currentTrackRef.current!).catch(() => null);
              return;
            }
            const nextQ = [...queueRef.current];
            if (nextQ.length > 0) {
              const next = nextQ.shift()!;
              if (mode === "all" && currentTrackRef.current) {
                nextQ.push(currentTrackRef.current);
              }
              queueRef.current = nextQ;
              setQueue([...nextQ]);
              playTrackRef.current(next).catch(() => null);
            } else if (mode === "all" && currentTrackRef.current) {
              playTrackRef.current(currentTrackRef.current).catch(() => null);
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
      const q = isShuffled ? shuffleArray(newQueue) : newQueue;
      queueRef.current = q;
      setQueue(q);
      await playTrack(track);
    },
    [playTrack, isShuffled]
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
    if (nextQ.length === 0) {
      if (repeatModeRef.current === "one" && currentTrackRef.current) {
        await playTrack(currentTrackRef.current);
      }
      return;
    }
    const nextTrack = nextQ.shift()!;
    if (repeatModeRef.current === "all" && currentTrackRef.current) {
      nextQ.push(currentTrackRef.current);
    }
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

  const removeFromQueue = useCallback((index: number) => {
    const updated = [...queueRef.current];
    updated.splice(index, 1);
    queueRef.current = updated;
    setQueue([...updated]);
  }, []);

  const toggleShuffle = useCallback(() => {
    setIsShuffled((prev) => {
      const next = !prev;
      if (next) {
        queueRef.current = shuffleArray(queueRef.current);
        setQueue([...queueRef.current]);
      }
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => null);
      return next;
    });
  }, []);

  const toggleRepeat = useCallback(() => {
    setRepeatMode((prev) => {
      const next: RepeatMode = prev === "off" ? "all" : prev === "all" ? "one" : "off";
      repeatModeRef.current = next;
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => null);
      return next;
    });
  }, []);

  const setSleepTimer = useCallback(
    (minutes: number | null) => {
      if (sleepTimerRef.current) {
        clearTimeout(sleepTimerRef.current);
        sleepTimerRef.current = null;
      }
      if (minutes === null) {
        setSleepTimerEnd(null);
        return;
      }
      const end = Date.now() + minutes * 60 * 1000;
      setSleepTimerEnd(end);
      sleepTimerRef.current = setTimeout(() => {
        pause().catch(() => null);
        setSleepTimerEnd(null);
      }, minutes * 60 * 1000);
    },
    [pause]
  );

  useEffect(() => {
    return () => {
      unloadSound().catch(() => null);
      if (sleepTimerRef.current) clearTimeout(sleepTimerRef.current);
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
        isShuffled,
        repeatMode,
        sleepTimerEnd,
        play,
        pause,
        resume,
        next,
        prev,
        seekTo,
        addToQueue,
        removeFromQueue,
        playFromUri,
        toggleShuffle,
        toggleRepeat,
        setSleepTimer,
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
