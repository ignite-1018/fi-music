import { Feather } from "@expo/vector-icons";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  Dimensions,
  Easing,
  FlatList,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { YTTrack } from "@workspace/api-client-react";
import { useLibrary } from "@/contexts/LibraryContext";
import { usePlayer } from "@/contexts/PlayerContext";
import { useColors } from "@/hooks/useColors";
import { AnimatedEqualizer } from "@/components/AnimatedEqualizer";

const { width } = Dimensions.get("window");
const ART_SIZE = width - 48;

type Tab = "player" | "lyrics" | "queue";

function formatMs(ms: number) {
  const s = Math.floor(ms / 1000);
  const m = Math.floor(s / 60);
  const sec = s % 60;
  return `${m}:${sec.toString().padStart(2, "0")}`;
}

function formatTimeLeft(endMs: number) {
  const left = Math.max(0, endMs - Date.now());
  const s = Math.floor(left / 1000);
  const m = Math.floor(s / 60);
  const sec = s % 60;
  return `${m}:${sec.toString().padStart(2, "0")}`;
}

// ── Pulsing ring around album art ──────────────────────────────────────────
function PulseRing({
  size,
  delay,
  color,
  isPlaying,
}: {
  size: number;
  delay: number;
  color: string;
  isPlaying: boolean;
}) {
  const scale = useRef(new Animated.Value(1)).current;
  const opacity = useRef(new Animated.Value(0)).current;
  const loopRef = useRef<Animated.CompositeAnimation | null>(null);

  useEffect(() => {
    if (loopRef.current) {
      loopRef.current.stop();
      loopRef.current = null;
    }
    if (!isPlaying) {
      Animated.timing(opacity, { toValue: 0, duration: 300, useNativeDriver: true }).start();
      return;
    }

    const loop = Animated.loop(
      Animated.sequence([
        Animated.delay(delay),
        Animated.parallel([
          Animated.timing(scale, {
            toValue: 1.35,
            duration: 2000,
            easing: Easing.out(Easing.quad),
            useNativeDriver: true,
          }),
          Animated.sequence([
            Animated.timing(opacity, {
              toValue: 0.55,
              duration: 200,
              useNativeDriver: true,
            }),
            Animated.timing(opacity, {
              toValue: 0,
              duration: 1800,
              useNativeDriver: true,
            }),
          ]),
        ]),
        Animated.parallel([
          Animated.timing(scale, { toValue: 1, duration: 0, useNativeDriver: true }),
        ]),
      ])
    );
    loopRef.current = loop;
    loop.start();

    return () => {
      loopRef.current?.stop();
      loopRef.current = null;
    };
  }, [isPlaying]);

  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: "absolute",
        width: size,
        height: size,
        borderRadius: size / 2,
        borderWidth: 1.5,
        borderColor: color,
        opacity,
        transform: [{ scale }],
      }}
    />
  );
}

// ── Rotating vinyl record overlay ─────────────────────────────────────────
function VinylSpin({
  size,
  isPlaying,
}: {
  size: number;
  isPlaying: boolean;
}) {
  const rot = useRef(new Animated.Value(0)).current;
  const loopRef = useRef<Animated.CompositeAnimation | null>(null);
  const lastVal = useRef(0);

  useEffect(() => {
    rot.addListener(({ value }) => {
      lastVal.current = value;
    });
    return () => rot.removeAllListeners();
  }, []);

  useEffect(() => {
    if (loopRef.current) {
      loopRef.current.stop();
      loopRef.current = null;
    }
    if (!isPlaying) return;

    const remaining = 1 - (lastVal.current % 1);
    const firstDur = remaining * 8000;

    const first = Animated.timing(rot, {
      toValue: Math.ceil(lastVal.current) + 1,
      duration: firstDur,
      easing: Easing.linear,
      useNativeDriver: true,
    });

    first.start(() => {
      const loop = Animated.loop(
        Animated.timing(rot, {
          toValue: rot.__getValue() + 1,
          duration: 8000,
          easing: Easing.linear,
          useNativeDriver: true,
        })
      );
      loopRef.current = loop;
      loop.start();
    });
  }, [isPlaying]);

  const spin = rot.interpolate({
    inputRange: [0, 1],
    outputRange: ["0deg", "360deg"],
  });

  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: "absolute",
        width: size,
        height: size,
        borderRadius: size / 2,
        transform: [{ rotate: spin }],
      }}
    >
      {/* Vinyl grooves overlay */}
      {[0.92, 0.78, 0.64].map((r, i) => (
        <View
          key={i}
          style={{
            position: "absolute",
            width: size * r,
            height: size * r,
            borderRadius: (size * r) / 2,
            borderWidth: 0.5,
            borderColor: "rgba(255,255,255,0.08)",
            top: (size * (1 - r)) / 2,
            left: (size * (1 - r)) / 2,
          }}
        />
      ))}
      {/* Center hole */}
      <View
        style={{
          position: "absolute",
          width: 18,
          height: 18,
          borderRadius: 9,
          backgroundColor: "rgba(0,0,0,0.7)",
          top: size / 2 - 9,
          left: size / 2 - 9,
          borderWidth: 1,
          borderColor: "rgba(255,255,255,0.15)",
        }}
      />
    </Animated.View>
  );
}

// ── Play button glow pulse ────────────────────────────────────────────────
function PlayButtonGlow({
  size,
  color,
  isPlaying,
}: {
  size: number;
  color: string;
  isPlaying: boolean;
}) {
  const glowOpacity = useRef(new Animated.Value(0)).current;
  const loopRef = useRef<Animated.CompositeAnimation | null>(null);

  useEffect(() => {
    if (loopRef.current) {
      loopRef.current.stop();
      loopRef.current = null;
    }
    if (!isPlaying) {
      Animated.timing(glowOpacity, { toValue: 0, duration: 300, useNativeDriver: true }).start();
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(glowOpacity, { toValue: 0.45, duration: 900, useNativeDriver: true }),
        Animated.timing(glowOpacity, { toValue: 0.15, duration: 900, useNativeDriver: true }),
      ])
    );
    loopRef.current = loop;
    loop.start();
    return () => {
      loopRef.current?.stop();
      loopRef.current = null;
    };
  }, [isPlaying]);

  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: "absolute",
        width: size + 24,
        height: size + 24,
        borderRadius: (size + 24) / 2,
        backgroundColor: color,
        opacity: glowOpacity,
        top: -12,
        left: -12,
      }}
    />
  );
}

function useLyrics(artist: string | null, title: string | null) {
  const [lyrics, setLyrics] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);

  useEffect(() => {
    if (!artist || !title) return;
    setLyrics(null);
    setError(false);
    setLoading(true);
    const domain = process.env["EXPO_PUBLIC_DOMAIN"];
    const base = domain ? `https://${domain}` : "";
    fetch(
      `${base}/api/youtube/lyrics?artist=${encodeURIComponent(artist)}&title=${encodeURIComponent(title)}`
    )
      .then((r) => r.json())
      .then((d: { lyrics?: string; error?: string }) => {
        if (d.lyrics) setLyrics(d.lyrics);
        else setError(true);
      })
      .catch(() => setError(true))
      .finally(() => setLoading(false));
  }, [artist, title]);

  return { lyrics, loading, error };
}

function LyricsTab({ artist, title }: { artist: string; title: string }) {
  const colors = useColors();
  const { lyrics, loading, error } = useLyrics(artist, title);

  if (loading) {
    return (
      <View style={styles.lyricsCenter}>
        <ActivityIndicator color={colors.primary} size="large" />
        <Text style={[styles.lyricsHint, { color: colors.mutedForeground }]}>
          Finding lyrics…
        </Text>
      </View>
    );
  }

  if (error || !lyrics) {
    return (
      <View style={styles.lyricsCenter}>
        <Feather name="mic-off" size={40} color={colors.mutedForeground} />
        <Text style={[styles.lyricsHint, { color: colors.mutedForeground, marginTop: 12 }]}>
          Lyrics not found for this track
        </Text>
      </View>
    );
  }

  return (
    <ScrollView
      style={{ flex: 1 }}
      contentContainerStyle={styles.lyricsScroll}
      showsVerticalScrollIndicator={false}
    >
      <Text style={[styles.lyricsText, { color: colors.foreground }]}>{lyrics}</Text>
    </ScrollView>
  );
}

function QueueTab({
  queue,
  onRemove,
}: {
  queue: YTTrack[];
  onRemove: (index: number) => void;
}) {
  const colors = useColors();

  if (queue.length === 0) {
    return (
      <View style={styles.lyricsCenter}>
        <Feather name="list" size={40} color={colors.mutedForeground} />
        <Text style={[styles.lyricsHint, { color: colors.mutedForeground, marginTop: 12 }]}>
          Queue is empty
        </Text>
      </View>
    );
  }

  return (
    <FlatList
      data={queue}
      keyExtractor={(t, i) => `${t.id}-${i}`}
      showsVerticalScrollIndicator={false}
      contentContainerStyle={{ paddingBottom: 16 }}
      renderItem={({ item, index }) => (
        <View style={[styles.queueItem, { borderBottomColor: colors.border }]}>
          <View style={styles.queueIndex}>
            <Text style={[styles.queueIndexText, { color: colors.mutedForeground }]}>
              {index + 1}
            </Text>
          </View>
          <Image
            source={{ uri: item.thumbnail }}
            style={styles.queueArt}
            contentFit="cover"
          />
          <View style={styles.queueInfo}>
            <Text style={[styles.queueTitle, { color: colors.foreground }]} numberOfLines={1}>
              {item.name}
            </Text>
            <Text style={[styles.queueArtist, { color: colors.mutedForeground }]} numberOfLines={1}>
              {item.artist}
            </Text>
          </View>
          <Pressable onPress={() => onRemove(index)} hitSlop={12} style={styles.queueRemove}>
            <Feather name="x" size={18} color={colors.mutedForeground} />
          </Pressable>
        </View>
      )}
    />
  );
}

function SleepTimerModal({
  visible,
  onClose,
  sleepTimerEnd,
  setSleepTimer,
}: {
  visible: boolean;
  onClose: () => void;
  sleepTimerEnd: number | null;
  setSleepTimer: (m: number | null) => void;
}) {
  const colors = useColors();
  const [, tick] = useState(0);

  useEffect(() => {
    if (!sleepTimerEnd || !visible) return;
    const id = setInterval(() => tick((n) => n + 1), 1000);
    return () => clearInterval(id);
  }, [sleepTimerEnd, visible]);

  const options = [15, 30, 45, 60];

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.modalBackdrop} onPress={onClose}>
        <Pressable style={[styles.modalSheet, { backgroundColor: colors.card }]}>
          <View style={styles.modalHandle} />
          <Text style={[styles.modalTitle, { color: colors.foreground }]}>Sleep Timer</Text>

          {sleepTimerEnd && (
            <View style={[styles.timerActive, { backgroundColor: colors.primary + "22" }]}>
              <Feather name="moon" size={16} color={colors.primary} />
              <Text style={[styles.timerActiveText, { color: colors.primary }]}>
                Stops in {formatTimeLeft(sleepTimerEnd)}
              </Text>
              <Pressable
                onPress={() => {
                  setSleepTimer(null);
                  onClose();
                }}
                hitSlop={8}
              >
                <Text style={[styles.timerCancelText, { color: colors.mutedForeground }]}>
                  Cancel
                </Text>
              </Pressable>
            </View>
          )}

          <Text style={[styles.modalSubtitle, { color: colors.mutedForeground }]}>
            Stop music after:
          </Text>
          <View style={styles.timerGrid}>
            {options.map((min) => (
              <TouchableOpacity
                key={min}
                style={[styles.timerOption, { backgroundColor: colors.background }]}
                onPress={() => {
                  setSleepTimer(min);
                  onClose();
                }}
              >
                <Text style={[styles.timerMinutes, { color: colors.foreground }]}>{min}</Text>
                <Text style={[styles.timerLabel, { color: colors.mutedForeground }]}>min</Text>
              </TouchableOpacity>
            ))}
          </View>
          <TouchableOpacity
            style={[styles.timerDismiss, { borderColor: colors.border }]}
            onPress={onClose}
          >
            <Text style={[styles.timerDismissText, { color: colors.mutedForeground }]}>
              Dismiss
            </Text>
          </TouchableOpacity>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

export default function PlayerScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const {
    currentTrack,
    isPlaying,
    isLoading,
    position,
    duration,
    pause,
    resume,
    next,
    prev,
    seekTo,
    queue,
    isShuffled,
    repeatMode,
    sleepTimerEnd,
    toggleShuffle,
    toggleRepeat,
    setSleepTimer,
    removeFromQueue,
  } = usePlayer();
  const { isLiked, toggleLike, isDownloaded, downloadProgress, downloadTrack } = useLibrary();

  const [activeTab, setActiveTab] = useState<Tab>("player");
  const [sleepModalVisible, setSleepModalVisible] = useState(false);

  const artScale = useRef(new Animated.Value(1)).current;
  const trackEntrance = useRef(new Animated.Value(0)).current;
  const prevTrackId = useRef<string | null>(null);

  // Album art scale when play/pause
  useEffect(() => {
    Animated.spring(artScale, {
      toValue: isPlaying ? 1 : 0.9,
      useNativeDriver: true,
      tension: 70,
      friction: 8,
    }).start();
  }, [isPlaying]);

  // Track change entrance animation
  useEffect(() => {
    if (!currentTrack) return;
    if (currentTrack.id !== prevTrackId.current) {
      prevTrackId.current = currentTrack.id;
      trackEntrance.setValue(0);
      Animated.spring(trackEntrance, {
        toValue: 1,
        useNativeDriver: true,
        tension: 60,
        friction: 10,
      }).start();
    }
  }, [currentTrack?.id]);

  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const botPad = Platform.OS === "web" ? 34 : insets.bottom;

  const handleTabPress = useCallback((tab: Tab) => {
    setActiveTab(tab);
  }, []);

  if (!currentTrack) {
    return (
      <View style={[styles.container, { backgroundColor: colors.background, paddingTop: topPad }]}>
        <Pressable onPress={() => router.back()} style={styles.iconBtn}>
          <Feather name="chevron-down" size={28} color={colors.mutedForeground} />
        </Pressable>
        <View style={styles.centered}>
          <Feather name="music" size={48} color={colors.mutedForeground} />
          <Text style={{ color: colors.mutedForeground, marginTop: 12, fontFamily: "Inter_400Regular" }}>
            Nothing playing right now
          </Text>
        </View>
      </View>
    );
  }

  const liked = isLiked(currentTrack.id);
  const downloaded = isDownloaded(currentTrack.id);
  const isDownloading = downloadProgress[currentTrack.id] !== undefined;
  const progressPct = duration > 0 ? position / duration : 0;

  const repeatColor =
    repeatMode !== "off" ? colors.primary : colors.mutedForeground;

  const trackTranslateY = trackEntrance.interpolate({
    inputRange: [0, 1],
    outputRange: [30, 0],
  });

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Blurred background */}
      <Image
        source={{ uri: currentTrack.thumbnail }}
        style={StyleSheet.absoluteFill}
        contentFit="cover"
        blurRadius={60}
      />
      <LinearGradient
        colors={["rgba(0,0,0,0.35)", "rgba(15,15,15,0.9)", "#0f0f0f"]}
        style={StyleSheet.absoluteFill}
        locations={[0, 0.45, 0.75]}
      />

      <View style={[styles.inner, { paddingTop: topPad + 8, paddingBottom: botPad + 16 }]}>
        {/* Top Bar */}
        <View style={styles.topBar}>
          <Pressable onPress={() => router.back()} hitSlop={12} style={styles.iconBtn}>
            <Feather name="chevron-down" size={28} color={colors.foreground} />
          </Pressable>
          <View style={styles.topCenter}>
            <Text style={[styles.nowLabel, { color: colors.mutedForeground }]}>NOW PLAYING</Text>
          </View>
          <Pressable hitSlop={12} style={styles.iconBtn} onPress={() => setSleepModalVisible(true)}>
            <Feather
              name="moon"
              size={22}
              color={sleepTimerEnd ? colors.primary : colors.foreground}
            />
          </Pressable>
        </View>

        {/* Tab Switcher */}
        <View style={[styles.tabBar, { backgroundColor: "rgba(255,255,255,0.07)" }]}>
          {(["player", "lyrics", "queue"] as Tab[]).map((tab) => (
            <Pressable
              key={tab}
              style={[
                styles.tabBtn,
                activeTab === tab && { backgroundColor: colors.primary },
              ]}
              onPress={() => handleTabPress(tab)}
            >
              <Text
                style={[
                  styles.tabLabel,
                  { color: activeTab === tab ? "#fff" : colors.mutedForeground },
                ]}
              >
                {tab === "player"
                  ? "NOW PLAYING"
                  : tab === "lyrics"
                  ? "LYRICS"
                  : `UP NEXT${queue.length > 0 ? ` · ${queue.length}` : ""}`}
              </Text>
            </Pressable>
          ))}
        </View>

        {/* Main Content */}
        {activeTab === "player" && (
          <View style={styles.artContainer}>
            {/* Pulsing rings */}
            <PulseRing size={ART_SIZE + 24} delay={0} color={colors.primary} isPlaying={isPlaying} />
            <PulseRing size={ART_SIZE + 24} delay={700} color={colors.primary} isPlaying={isPlaying} />
            <PulseRing size={ART_SIZE + 24} delay={1400} color={colors.primary} isPlaying={isPlaying} />

            <Animated.View
              style={{
                transform: [{ scale: artScale }],
                shadowColor: colors.primary,
                shadowOffset: { width: 0, height: 8 },
                shadowOpacity: isPlaying ? 0.5 : 0.2,
                shadowRadius: 24,
                elevation: 20,
              }}
            >
              <Image
                source={{ uri: currentTrack.thumbnail }}
                style={[styles.art, { width: ART_SIZE, height: ART_SIZE }]}
                contentFit="cover"
              />
              {/* Vinyl spin overlay */}
              <VinylSpin size={ART_SIZE} isPlaying={isPlaying} />
            </Animated.View>
          </View>
        )}

        {activeTab === "lyrics" && (
          <View style={styles.tabContent}>
            <LyricsTab artist={currentTrack.artist} title={currentTrack.name} />
          </View>
        )}

        {activeTab === "queue" && (
          <View style={styles.tabContent}>
            <QueueTab queue={queue} onRemove={removeFromQueue} />
          </View>
        )}

        {/* Track Info + Like + Equalizer */}
        <Animated.View
          style={[
            styles.trackRow,
            {
              opacity: trackEntrance,
              transform: [{ translateY: trackTranslateY }],
            },
          ]}
        >
          <View style={styles.trackText}>
            <View style={styles.trackNameRow}>
              <Text style={[styles.trackName, { color: colors.foreground }]} numberOfLines={1}>
                {currentTrack.name}
              </Text>
              {isPlaying && (
                <View style={styles.equalizerWrap}>
                  <AnimatedEqualizer isPlaying={isPlaying} color={colors.primary} />
                </View>
              )}
            </View>
            <Text style={[styles.artistName, { color: colors.mutedForeground }]} numberOfLines={1}>
              {currentTrack.artist}
            </Text>
          </View>
          <Pressable onPress={() => toggleLike(currentTrack)} hitSlop={12}>
            <Feather
              name="heart"
              size={24}
              color={liked ? colors.primary : colors.mutedForeground}
            />
          </Pressable>
        </Animated.View>

        {/* Progress Bar */}
        <View style={styles.progressArea}>
          <Pressable
            style={styles.progressTrack}
            onPress={(e) => {
              const ratio = e.nativeEvent.locationX / (width - 48);
              seekTo(Math.max(0, Math.min(1, ratio)) * duration).catch(() => null);
            }}
          >
            <View style={[styles.progressBg, { backgroundColor: colors.secondary }]}>
              <View
                style={[
                  styles.progressFill,
                  {
                    width: `${Math.min(100, progressPct * 100)}%`,
                    backgroundColor: colors.primary,
                  },
                ]}
              />
            </View>
            <View
              style={[
                styles.progressThumb,
                { left: `${Math.min(98, progressPct * 100)}%`, backgroundColor: "#fff" },
              ]}
            />
          </Pressable>
          <View style={styles.timeRow}>
            <Text style={[styles.time, { color: colors.mutedForeground }]}>{formatMs(position)}</Text>
            <Text style={[styles.time, { color: colors.mutedForeground }]}>{formatMs(duration)}</Text>
          </View>
        </View>

        {/* Controls */}
        <View style={styles.controls}>
          <Pressable hitSlop={16} onPress={() => prev().catch(() => null)} style={styles.ctrlBtn}>
            <Feather name="skip-back" size={30} color={colors.foreground} />
          </Pressable>

          <View style={styles.playBtnWrap}>
            <PlayButtonGlow size={68} color={colors.primary} isPlaying={isPlaying} />
            <Pressable
              style={[styles.playBtn, { backgroundColor: colors.primary }]}
              onPress={() => (isPlaying ? pause() : resume()).catch(() => null)}
            >
              {isLoading ? (
                <ActivityIndicator color="#fff" size="small" />
              ) : (
                <Feather name={isPlaying ? "pause" : "play"} size={30} color="#fff" />
              )}
            </Pressable>
          </View>

          <Pressable hitSlop={16} onPress={() => next().catch(() => null)} style={styles.ctrlBtn}>
            <Feather name="skip-forward" size={30} color={colors.foreground} />
          </Pressable>
        </View>

        {/* Extras */}
        <View style={styles.extras}>
          <Pressable hitSlop={12} onPress={toggleShuffle}>
            <View style={styles.extraBtn}>
              <Feather
                name="shuffle"
                size={20}
                color={isShuffled ? colors.primary : colors.mutedForeground}
              />
              {isShuffled && (
                <View style={[styles.activeDot, { backgroundColor: colors.primary }]} />
              )}
            </View>
          </Pressable>

          <Pressable
            hitSlop={12}
            onPress={() => {
              if (!downloaded && !isDownloading) downloadTrack(currentTrack).catch(() => null);
            }}
          >
            <Feather
              name={downloaded ? "check-circle" : isDownloading ? "loader" : "download"}
              size={20}
              color={downloaded ? colors.primary : colors.mutedForeground}
            />
          </Pressable>

          <Pressable hitSlop={12} onPress={toggleRepeat}>
            <View style={styles.extraBtn}>
              <Feather name="repeat" size={20} color={repeatColor} />
              {repeatMode === "one" && (
                <View style={styles.repeatOneBadge}>
                  <Text style={styles.repeatOneText}>1</Text>
                </View>
              )}
              {repeatMode !== "off" && (
                <View style={[styles.activeDot, { backgroundColor: colors.primary }]} />
              )}
            </View>
          </Pressable>

          <Pressable hitSlop={12} onPress={() => setSleepModalVisible(true)}>
            <View style={styles.extraBtn}>
              <Feather
                name="moon"
                size={20}
                color={sleepTimerEnd ? colors.primary : colors.mutedForeground}
              />
              {sleepTimerEnd && (
                <View style={[styles.activeDot, { backgroundColor: colors.primary }]} />
              )}
            </View>
          </Pressable>
        </View>
      </View>

      <SleepTimerModal
        visible={sleepModalVisible}
        onClose={() => setSleepModalVisible(false)}
        sleepTimerEnd={sleepTimerEnd}
        setSleepTimer={setSleepTimer}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  inner: {
    flex: 1,
    paddingHorizontal: 24,
  },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 14,
  },
  topCenter: { alignItems: "center", flex: 1 },
  nowLabel: {
    fontSize: 10,
    fontFamily: "Inter_600SemiBold",
    letterSpacing: 2,
  },
  iconBtn: { padding: 4 },

  tabBar: {
    flexDirection: "row",
    borderRadius: 10,
    padding: 3,
    marginBottom: 16,
    gap: 2,
  },
  tabBtn: {
    flex: 1,
    paddingVertical: 7,
    borderRadius: 8,
    alignItems: "center",
  },
  tabLabel: {
    fontSize: 9,
    fontFamily: "Inter_600SemiBold",
    letterSpacing: 0.8,
  },

  artContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 8,
  },
  art: {
    borderRadius: 12,
    backgroundColor: "#282828",
  },

  tabContent: {
    flex: 1,
    marginBottom: 8,
  },

  lyricsCenter: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    gap: 8,
  },
  lyricsHint: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    textAlign: "center",
  },
  lyricsScroll: {
    paddingHorizontal: 4,
    paddingBottom: 16,
  },
  lyricsText: {
    fontSize: 16,
    fontFamily: "Inter_400Regular",
    lineHeight: 28,
  },

  queueItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 12,
  },
  queueIndex: { width: 20, alignItems: "center" },
  queueIndexText: { fontSize: 12, fontFamily: "Inter_400Regular" },
  queueArt: { width: 44, height: 44, borderRadius: 4, backgroundColor: "#282828" },
  queueInfo: { flex: 1 },
  queueTitle: { fontSize: 13, fontFamily: "Inter_500Medium", marginBottom: 2 },
  queueArtist: { fontSize: 11, fontFamily: "Inter_400Regular" },
  queueRemove: { padding: 4 },

  trackRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 14,
    gap: 16,
  },
  trackText: { flex: 1 },
  trackNameRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 4,
  },
  trackName: {
    fontSize: 20,
    fontFamily: "Inter_700Bold",
    letterSpacing: -0.3,
    flexShrink: 1,
  },
  equalizerWrap: {
    paddingBottom: 2,
  },
  artistName: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
  },

  progressArea: { marginBottom: 20 },
  progressTrack: {
    paddingVertical: 10,
    position: "relative",
  },
  progressBg: {
    height: 3,
    borderRadius: 2,
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    borderRadius: 2,
  },
  progressThumb: {
    position: "absolute",
    top: 7,
    width: 12,
    height: 12,
    borderRadius: 6,
    marginLeft: -6,
  },
  timeRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 4,
  },
  time: {
    fontSize: 11,
    fontFamily: "Inter_400Regular",
  },

  controls: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 44,
    marginBottom: 22,
  },
  ctrlBtn: {
    padding: 4,
  },
  playBtnWrap: {
    position: "relative",
    alignItems: "center",
    justifyContent: "center",
  },
  playBtn: {
    width: 68,
    height: 68,
    borderRadius: 34,
    alignItems: "center",
    justifyContent: "center",
  },

  extras: {
    flexDirection: "row",
    justifyContent: "center",
    gap: 36,
  },
  extraBtn: {
    alignItems: "center",
    position: "relative",
  },
  activeDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    position: "absolute",
    bottom: -6,
    alignSelf: "center",
  },
  repeatOneBadge: {
    position: "absolute",
    top: -4,
    right: -6,
    backgroundColor: "#1DB954",
    borderRadius: 6,
    width: 12,
    height: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  repeatOneText: {
    fontSize: 8,
    fontFamily: "Inter_700Bold",
    color: "#fff",
  },

  centered: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },

  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.6)",
    justifyContent: "flex-end",
  },
  modalSheet: {
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    paddingBottom: 36,
    gap: 16,
  },
  modalHandle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: "rgba(255,255,255,0.2)",
    alignSelf: "center",
    marginBottom: 4,
  },
  modalTitle: {
    fontSize: 18,
    fontFamily: "Inter_700Bold",
    textAlign: "center",
  },
  modalSubtitle: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    textAlign: "center",
  },
  timerActive: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    padding: 12,
    borderRadius: 10,
  },
  timerActiveText: {
    flex: 1,
    fontSize: 14,
    fontFamily: "Inter_500Medium",
  },
  timerCancelText: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
  },
  timerGrid: {
    flexDirection: "row",
    gap: 10,
  },
  timerOption: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: "center",
  },
  timerMinutes: {
    fontSize: 22,
    fontFamily: "Inter_700Bold",
  },
  timerLabel: {
    fontSize: 11,
    fontFamily: "Inter_400Regular",
  },
  timerDismiss: {
    borderWidth: 1,
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: "center",
  },
  timerDismissText: {
    fontSize: 14,
    fontFamily: "Inter_500Medium",
  },
});
