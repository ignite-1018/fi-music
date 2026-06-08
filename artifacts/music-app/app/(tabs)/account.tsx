import { Feather } from "@expo/vector-icons";
import { Image } from "expo-image";
import AsyncStorage from "@react-native-async-storage/async-storage";
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { YTTrack } from "@workspace/api-client-react";
import { usePlayer } from "@/contexts/PlayerContext";
import { useColors } from "@/hooks/useColors";
import { TrackItem } from "@/components/TrackItem";

const BASE_URL = process.env["EXPO_PUBLIC_DOMAIN"]
  ? `https://${process.env["EXPO_PUBLIC_DOMAIN"]}`
  : "";

const HISTORY_KEY = "@listening_history";
const PREFS_KEY = "@ai_prefs";

interface TrackWithReason extends YTTrack {
  reason?: string;
}

interface VibePlaylist {
  playlistName: string;
  description: string;
  tracks: YTTrack[];
}

interface Prefs {
  mood: string;
  genres: string[];
}

const MOODS = [
  { label: "Energetic", emoji: "⚡", color: "#FF6B35" },
  { label: "Chill", emoji: "🌊", color: "#4ECDC4" },
  { label: "Focus", emoji: "🎯", color: "#A78BFA" },
  { label: "Happy", emoji: "☀️", color: "#FFD93D" },
  { label: "Sad", emoji: "🌧️", color: "#6B8CFF" },
  { label: "Romantic", emoji: "🌹", color: "#FF6B9D" },
  { label: "Party", emoji: "🎉", color: "#FF4757" },
  { label: "Sleep", emoji: "🌙", color: "#5352ED" },
];

const GENRES = [
  "Pop", "Hip-Hop", "R&B", "Rock", "Electronic", "Jazz", "Classical",
  "Reggae", "Country", "Afrobeats", "K-Pop", "Latin", "Metal", "Indie",
  "Soul", "Lo-fi",
];

const PRESET_VIBES = [
  { label: "Late Night Drive", emoji: "🚗" },
  { label: "Workout Pump", emoji: "💪" },
  { label: "Sunday Morning", emoji: "☕" },
  { label: "Heartbreak", emoji: "💔" },
  { label: "Summer Vibes", emoji: "🏖️" },
  { label: "Study Session", emoji: "📚" },
  { label: "City Lights", emoji: "🌃" },
  { label: "Deep Feels", emoji: "🎭" },
];

async function apiPost<T>(path: string, body: object): Promise<T> {
  const resp = await fetch(`${BASE_URL}/api${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!resp.ok) throw new Error(`API ${resp.status}`);
  return resp.json() as Promise<T>;
}

// ─── Section header ────────────────────────────────────────────────────────────
function SectionHeader({
  title,
  subtitle,
  action,
  onAction,
  loading,
}: {
  title: string;
  subtitle?: string;
  action?: string;
  onAction?: () => void;
  loading?: boolean;
}) {
  const colors = useColors();
  return (
    <View style={styles.sectionHeader}>
      <View style={{ flex: 1 }}>
        <Text style={[styles.sectionTitle, { color: colors.foreground }]}>{title}</Text>
        {subtitle && (
          <Text style={[styles.sectionSubtitle, { color: colors.mutedForeground }]}>{subtitle}</Text>
        )}
      </View>
      {action && onAction && (
        <TouchableOpacity onPress={onAction} style={styles.actionBtn} disabled={loading}>
          {loading ? (
            <ActivityIndicator size="small" color={colors.primary} />
          ) : (
            <Text style={[styles.actionText, { color: colors.primary }]}>{action}</Text>
          )}
        </TouchableOpacity>
      )}
    </View>
  );
}

// ─── Track card (horizontal scroll) ───────────────────────────────────────────
function TrackCard({ track, queue, onPlay }: { track: YTTrack; queue: YTTrack[]; onPlay: () => void }) {
  const colors = useColors();
  return (
    <TouchableOpacity style={[styles.trackCard, { backgroundColor: colors.card }]} onPress={onPlay} activeOpacity={0.8}>
      <Image source={{ uri: track.thumbnail }} style={styles.trackCardThumb} contentFit="cover" />
      <View style={styles.trackCardInfo}>
        <Text style={[styles.trackCardName, { color: colors.foreground }]} numberOfLines={2}>
          {track.name}
        </Text>
        <Text style={[styles.trackCardArtist, { color: colors.mutedForeground }]} numberOfLines={1}>
          {track.artist}
        </Text>
      </View>
      <View style={[styles.trackCardPlay, { backgroundColor: colors.primary }]}>
        <Feather name="play" size={12} color="#fff" />
      </View>
    </TouchableOpacity>
  );
}

// ─── Reason pill ───────────────────────────────────────────────────────────────
function ReasonPill({ reason, color }: { reason: string; color: string }) {
  return (
    <View style={[styles.reasonPill, { backgroundColor: color + "20" }]}>
      <Feather name="zap" size={9} color={color} />
      <Text style={[styles.reasonText, { color }]} numberOfLines={1}>{reason}</Text>
    </View>
  );
}

// ─── Main screen ───────────────────────────────────────────────────────────────
export default function ForYouScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const { currentTrack, play } = usePlayer();

  const [prefs, setPrefs] = useState<Prefs>({ mood: "", genres: [] });
  const [history, setHistory] = useState<Array<{ name: string; artist: string }>>([]);

  const [recommendations, setRecommendations] = useState<TrackWithReason[]>([]);
  const [loadingRecs, setLoadingRecs] = useState(false);
  const [recsError, setRecsError] = useState(false);

  const [vibeInput, setVibeInput] = useState("");
  const [vibeResult, setVibeResult] = useState<VibePlaylist | null>(null);
  const [loadingVibe, setLoadingVibe] = useState(false);

  const [similarTracks, setSimilarTracks] = useState<YTTrack[]>([]);
  const [loadingSimilar, setLoadingSimilar] = useState(false);

  const pulseAnim = useRef(new Animated.Value(1)).current;

  // Load history + prefs from storage
  useEffect(() => {
    Promise.all([
      AsyncStorage.getItem(HISTORY_KEY),
      AsyncStorage.getItem(PREFS_KEY),
    ]).then(([h, p]) => {
      if (h) {
        try { setHistory(JSON.parse(h) as typeof history); } catch { null; }
      }
      if (p) {
        try { setPrefs(JSON.parse(p) as Prefs); } catch { null; }
      }
    }).catch(() => null);
  }, []);

  // Track current song in history
  useEffect(() => {
    if (!currentTrack) return;
    setHistory((prev) => {
      const entry = { name: currentTrack.name, artist: currentTrack.artist };
      const filtered = prev.filter((h) => h.name !== entry.name);
      const next = [entry, ...filtered].slice(0, 50);
      AsyncStorage.setItem(HISTORY_KEY, JSON.stringify(next)).catch(() => null);
      return next;
    });
  }, [currentTrack?.id]);

  // Save prefs
  const savePrefs = useCallback((p: Prefs) => {
    setPrefs(p);
    AsyncStorage.setItem(PREFS_KEY, JSON.stringify(p)).catch(() => null);
  }, []);

  const toggleMood = (mood: string) => {
    savePrefs({ ...prefs, mood: prefs.mood === mood ? "" : mood });
  };

  const toggleGenre = (genre: string) => {
    const genres = prefs.genres.includes(genre)
      ? prefs.genres.filter((g) => g !== genre)
      : [...prefs.genres, genre].slice(0, 5);
    savePrefs({ ...prefs, genres });
  };

  // Pulse animation while loading
  useEffect(() => {
    if (loadingRecs) {
      Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, { toValue: 0.6, duration: 700, useNativeDriver: true }),
          Animated.timing(pulseAnim, { toValue: 1, duration: 700, useNativeDriver: true }),
        ])
      ).start();
    } else {
      pulseAnim.setValue(1);
    }
  }, [loadingRecs, pulseAnim]);

  const fetchRecommendations = useCallback(async () => {
    setLoadingRecs(true);
    setRecsError(false);
    try {
      const data = await apiPost<{ tracks: TrackWithReason[] }>("/ai/recommendations", {
        history,
        currentTrack: currentTrack
          ? { name: currentTrack.name, artist: currentTrack.artist }
          : undefined,
        mood: prefs.mood,
        genres: prefs.genres,
      });
      setRecommendations(data.tracks ?? []);
    } catch {
      setRecsError(true);
    } finally {
      setLoadingRecs(false);
    }
  }, [history, currentTrack, prefs]);

  const fetchVibe = useCallback(async (vibe: string) => {
    if (!vibe.trim()) return;
    setLoadingVibe(true);
    setVibeResult(null);
    try {
      const data = await apiPost<VibePlaylist>("/ai/vibe-playlist", { vibe: vibe.trim() });
      setVibeResult(data);
    } catch {
      null;
    } finally {
      setLoadingVibe(false);
    }
  }, []);

  const fetchSimilar = useCallback(async () => {
    if (!currentTrack) return;
    setLoadingSimilar(true);
    setSimilarTracks([]);
    try {
      const data = await apiPost<{ tracks: YTTrack[] }>("/ai/similar", {
        name: currentTrack.name,
        artist: currentTrack.artist,
      });
      setSimilarTracks(data.tracks ?? []);
    } catch {
      null;
    } finally {
      setLoadingSimilar(false);
    }
  }, [currentTrack]);

  // Auto-fetch recs on first load if history exists
  const hasFetched = useRef(false);
  useEffect(() => {
    if (!hasFetched.current && history.length > 0 && recommendations.length === 0) {
      hasFetched.current = true;
      fetchRecommendations().catch(() => null);
    }
  }, [history, fetchRecommendations, recommendations.length]);

  const activeMood = MOODS.find((m) => m.label === prefs.mood);

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Header */}
      <View style={[styles.header, { paddingTop: topPad + 12 }]}>
        <View>
          <Text style={[styles.headerTitle, { color: colors.foreground }]}>For You</Text>
          <Text style={[styles.headerSub, { color: colors.mutedForeground }]}>
            AI-powered music discovery
          </Text>
        </View>
        <View style={[styles.aiBadge, { backgroundColor: colors.primary + "20" }]}>
          <Feather name="cpu" size={11} color={colors.primary} />
          <Text style={[styles.aiBadgeText, { color: colors.primary }]}>AI</Text>
        </View>
      </View>

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingBottom: 160 }}
        showsVerticalScrollIndicator={false}
      >
        {/* Now Playing context */}
        {currentTrack && (
          <View style={[styles.nowPlayingBanner, { backgroundColor: colors.primary + "15", borderColor: colors.primary + "40" }]}>
            <Feather name="music" size={13} color={colors.primary} />
            <Text style={[styles.nowPlayingText, { color: colors.foreground }]} numberOfLines={1}>
              Tuning to: <Text style={{ color: colors.primary, fontFamily: "Inter_600SemiBold" }}>{currentTrack.name}</Text>
            </Text>
          </View>
        )}

        {/* Mood Selector */}
        <View style={styles.section}>
          <SectionHeader title="Your Vibe" subtitle="Shapes every recommendation" />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.moodRow}>
            {MOODS.map((m) => {
              const active = prefs.mood === m.label;
              return (
                <Pressable
                  key={m.label}
                  onPress={() => toggleMood(m.label)}
                  style={[
                    styles.moodChip,
                    {
                      backgroundColor: active ? m.color : colors.card,
                      borderColor: active ? m.color : colors.border,
                    },
                  ]}
                >
                  <Text style={styles.moodEmoji}>{m.emoji}</Text>
                  <Text style={[styles.moodLabel, { color: active ? "#fff" : colors.mutedForeground }]}>
                    {m.label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>

        {/* Genre Selector */}
        <View style={styles.section}>
          <SectionHeader title="Your Genres" subtitle="Pick up to 5" />
          <View style={styles.genreWrap}>
            {GENRES.map((g) => {
              const active = prefs.genres.includes(g);
              return (
                <Pressable
                  key={g}
                  onPress={() => toggleGenre(g)}
                  style={[
                    styles.genreChip,
                    {
                      backgroundColor: active ? colors.primary : colors.card,
                      borderColor: active ? colors.primary : colors.border,
                    },
                  ]}
                >
                  <Text style={[styles.genreLabel, { color: active ? "#fff" : colors.mutedForeground }]}>
                    {g}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* AI Recommendations */}
        <View style={styles.section}>
          <SectionHeader
            title="Recommended For You"
            subtitle={
              activeMood
                ? `${activeMood.emoji} ${prefs.mood} · ${history.length} tracks in history`
                : `${history.length} tracks in history`
            }
            action={loadingRecs ? undefined : recommendations.length > 0 ? "Refresh" : "Generate"}
            onAction={fetchRecommendations}
            loading={loadingRecs}
          />

          {loadingRecs && (
            <Animated.View style={[styles.loadingCard, { backgroundColor: colors.card, opacity: pulseAnim }]}>
              <Feather name="cpu" size={28} color={colors.primary} />
              <Text style={[styles.loadingTitle, { color: colors.foreground }]}>AI is curating your playlist…</Text>
              <Text style={[styles.loadingSubtitle, { color: colors.mutedForeground }]}>
                Analysing your taste, mood{prefs.genres.length > 0 ? `, and ${prefs.genres.slice(0,2).join("/")} preferences` : ""}
              </Text>
            </Animated.View>
          )}

          {!loadingRecs && recsError && (
            <View style={[styles.errorCard, { backgroundColor: colors.card }]}>
              <Feather name="wifi-off" size={24} color={colors.mutedForeground} />
              <Text style={[styles.errorText, { color: colors.mutedForeground }]}>Couldn't connect. Check your internet.</Text>
              <TouchableOpacity onPress={() => fetchRecommendations().catch(() => null)} style={[styles.retryBtn, { backgroundColor: colors.primary }]}>
                <Text style={styles.retryBtnText}>Try Again</Text>
              </TouchableOpacity>
            </View>
          )}

          {!loadingRecs && !recsError && recommendations.length === 0 && (
            <View style={[styles.emptyCard, { backgroundColor: colors.card }]}>
              <Text style={styles.emptyEmoji}>🎵</Text>
              <Text style={[styles.emptyTitle, { color: colors.foreground }]}>Ready to discover?</Text>
              <Text style={[styles.emptySubtitle, { color: colors.mutedForeground }]}>
                {history.length > 0
                  ? "Tap Generate to get AI-curated picks based on your listening."
                  : "Play a few songs first so the AI learns your taste, then tap Generate."}
              </Text>
              <TouchableOpacity
                onPress={() => fetchRecommendations().catch(() => null)}
                style={[styles.generateBtn, { backgroundColor: colors.primary }]}
              >
                <Feather name="cpu" size={14} color="#fff" />
                <Text style={styles.generateBtnText}>Generate My Mix</Text>
              </TouchableOpacity>
            </View>
          )}

          {!loadingRecs && recommendations.length > 0 &&
            recommendations.map((track, i) => (
              <View key={`${track.id}-${i}`}>
                {track.reason && (
                  <ReasonPill reason={track.reason} color={activeMood?.color ?? colors.primary} />
                )}
                <TrackItem
                  track={track}
                  queue={recommendations.slice(i + 1)}
                  showDownload
                />
              </View>
            ))}
        </View>

        {/* Vibe Playlist Generator */}
        <View style={styles.section}>
          <SectionHeader title="Vibe Generator" subtitle="Describe a feeling, get a playlist" />

          {/* Preset vibes */}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.vibePresetRow}>
            {PRESET_VIBES.map((v) => (
              <TouchableOpacity
                key={v.label}
                style={[styles.vibePreset, { backgroundColor: colors.card, borderColor: colors.border }]}
                onPress={() => {
                  setVibeInput(v.label);
                  fetchVibe(v.label).catch(() => null);
                }}
                activeOpacity={0.75}
              >
                <Text style={styles.vibePresetEmoji}>{v.emoji}</Text>
                <Text style={[styles.vibePresetLabel, { color: colors.foreground }]}>{v.label}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>

          {/* Custom vibe input */}
          <View style={[styles.vibeInputRow, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <TextInput
              style={[styles.vibeInput, { color: colors.foreground }]}
              placeholder="Type any vibe, mood, or feeling…"
              placeholderTextColor={colors.mutedForeground}
              value={vibeInput}
              onChangeText={setVibeInput}
              onSubmitEditing={() => fetchVibe(vibeInput).catch(() => null)}
              returnKeyType="go"
            />
            <TouchableOpacity
              style={[styles.vibeGoBtn, { backgroundColor: colors.primary, opacity: loadingVibe ? 0.6 : 1 }]}
              onPress={() => fetchVibe(vibeInput).catch(() => null)}
              disabled={loadingVibe || !vibeInput.trim()}
            >
              {loadingVibe ? (
                <ActivityIndicator size="small" color="#fff" />
              ) : (
                <Feather name="arrow-right" size={16} color="#fff" />
              )}
            </TouchableOpacity>
          </View>

          {vibeResult && !loadingVibe && (
            <View>
              <View style={[styles.vibeResultHeader, { backgroundColor: colors.primary + "15" }]}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.vibeResultName, { color: colors.foreground }]}>{vibeResult.playlistName}</Text>
                  <Text style={[styles.vibeResultDesc, { color: colors.mutedForeground }]}>{vibeResult.description}</Text>
                </View>
                {vibeResult.tracks.length > 0 && (
                  <TouchableOpacity
                    style={[styles.vibePlayAll, { backgroundColor: colors.primary }]}
                    onPress={() => play(vibeResult.tracks[0]!, vibeResult.tracks.slice(1)).catch(() => null)}
                  >
                    <Feather name="play" size={12} color="#fff" />
                    <Text style={styles.vibePlayAllText}>Play All</Text>
                  </TouchableOpacity>
                )}
              </View>
              {vibeResult.tracks.map((track, i) => (
                <TrackItem
                  key={`vibe-${track.id}-${i}`}
                  track={track}
                  queue={vibeResult.tracks.slice(i + 1)}
                  showDownload
                />
              ))}
            </View>
          )}
        </View>

        {/* Because You're Playing */}
        {currentTrack && (
          <View style={styles.section}>
            <SectionHeader
              title={`Because You're Playing`}
              subtitle={`Similar to "${currentTrack.name.slice(0, 30)}${currentTrack.name.length > 30 ? "…" : ""}"`}
              action={loadingSimilar ? undefined : "Find Similar"}
              onAction={fetchSimilar}
              loading={loadingSimilar}
            />

            {loadingSimilar && (
              <View style={[styles.loadingCard, { backgroundColor: colors.card }]}>
                <ActivityIndicator color={colors.primary} size="large" />
                <Text style={[styles.loadingSubtitle, { color: colors.mutedForeground, marginTop: 8 }]}>
                  Finding songs with similar sonic DNA…
                </Text>
              </View>
            )}

            {!loadingSimilar && similarTracks.length > 0 && (
              <>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.cardRow}>
                  {similarTracks.map((track, i) => (
                    <TrackCard
                      key={`sim-${track.id}-${i}`}
                      track={track}
                      queue={similarTracks.slice(i + 1)}
                      onPlay={() => play(track, similarTracks.slice(i + 1)).catch(() => null)}
                    />
                  ))}
                </ScrollView>
              </>
            )}

            {!loadingSimilar && similarTracks.length === 0 && (
              <TouchableOpacity
                style={[styles.similarPrompt, { backgroundColor: colors.card, borderColor: colors.border }]}
                onPress={() => fetchSimilar().catch(() => null)}
                activeOpacity={0.8}
              >
                <Text style={styles.similarEmoji}>🔍</Text>
                <Text style={[styles.similarPromptText, { color: colors.foreground }]}>
                  Find songs that sound like this
                </Text>
                <Feather name="chevron-right" size={16} color={colors.mutedForeground} />
              </TouchableOpacity>
            )}
          </View>
        )}

        {/* Listening Stats */}
        {history.length > 0 && (
          <View style={styles.section}>
            <SectionHeader title="Your Listening DNA" />
            <View style={[styles.statsCard, { backgroundColor: colors.card }]}>
              <View style={styles.statItem}>
                <Text style={[styles.statValue, { color: colors.primary }]}>{history.length}</Text>
                <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>Tracks played</Text>
              </View>
              <View style={[styles.statDivider, { backgroundColor: colors.border }]} />
              <View style={styles.statItem}>
                <Text style={[styles.statValue, { color: colors.primary }]}>
                  {new Set(history.map((h) => h.artist)).size}
                </Text>
                <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>Artists</Text>
              </View>
              <View style={[styles.statDivider, { backgroundColor: colors.border }]} />
              <View style={styles.statItem}>
                <Text style={[styles.statValue, { color: colors.primary }]}>
                  {prefs.genres.length > 0 ? prefs.genres.length : "–"}
                </Text>
                <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>Genres liked</Text>
              </View>
            </View>

            {/* Top artists */}
            <View style={[styles.topArtistsCard, { backgroundColor: colors.card }]}>
              <Text style={[styles.topArtistsTitle, { color: colors.foreground }]}>Most Played Artists</Text>
              {(() => {
                const counts: Record<string, number> = {};
                history.forEach((h) => { counts[h.artist] = (counts[h.artist] ?? 0) + 1; });
                return Object.entries(counts)
                  .sort((a, b) => b[1] - a[1])
                  .slice(0, 5)
                  .map(([artist, count], i) => (
                    <View key={artist} style={styles.artistRow}>
                      <Text style={[styles.artistRank, { color: colors.primary }]}>#{i + 1}</Text>
                      <Text style={[styles.artistName, { color: colors.foreground }]} numberOfLines={1}>{artist}</Text>
                      <Text style={[styles.artistCount, { color: colors.mutedForeground }]}>{count} plays</Text>
                    </View>
                  ));
              })()}
            </View>

            <TouchableOpacity
              style={[styles.clearBtn, { borderColor: colors.border }]}
              onPress={async () => {
                await AsyncStorage.removeItem(HISTORY_KEY).catch(() => null);
                setHistory([]);
                setRecommendations([]);
              }}
            >
              <Feather name="trash-2" size={13} color={colors.mutedForeground} />
              <Text style={[styles.clearBtnText, { color: colors.mutedForeground }]}>Clear listening history</Text>
            </TouchableOpacity>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

// ─── Styles ────────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    paddingHorizontal: 16,
    paddingBottom: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  headerTitle: { fontSize: 28, fontFamily: "Inter_700Bold", letterSpacing: -0.5 },
  headerSub: { fontSize: 12, fontFamily: "Inter_400Regular", marginTop: 2 },
  aiBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
  },
  aiBadgeText: { fontSize: 11, fontFamily: "Inter_700Bold", letterSpacing: 1 },

  nowPlayingBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginHorizontal: 16,
    marginBottom: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
  },
  nowPlayingText: { fontSize: 12, fontFamily: "Inter_400Regular", flex: 1 },

  section: { marginBottom: 8 },
  sectionHeader: { flexDirection: "row", alignItems: "center", paddingHorizontal: 16, marginBottom: 10, marginTop: 8 },
  sectionTitle: { fontSize: 18, fontFamily: "Inter_700Bold", letterSpacing: -0.3 },
  sectionSubtitle: { fontSize: 12, fontFamily: "Inter_400Regular", marginTop: 2 },
  actionBtn: { paddingLeft: 12, paddingVertical: 4 },
  actionText: { fontSize: 13, fontFamily: "Inter_600SemiBold" },

  moodRow: { paddingHorizontal: 16, gap: 8 },
  moodChip: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    gap: 5,
  },
  moodEmoji: { fontSize: 15 },
  moodLabel: { fontSize: 12, fontFamily: "Inter_600SemiBold" },

  genreWrap: { flexDirection: "row", flexWrap: "wrap", paddingHorizontal: 16, gap: 8 },
  genreChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 16,
    borderWidth: 1,
  },
  genreLabel: { fontSize: 12, fontFamily: "Inter_500Medium" },

  loadingCard: {
    marginHorizontal: 16,
    borderRadius: 16,
    padding: 32,
    alignItems: "center",
    gap: 10,
  },
  loadingTitle: { fontSize: 16, fontFamily: "Inter_600SemiBold", textAlign: "center" },
  loadingSubtitle: { fontSize: 13, fontFamily: "Inter_400Regular", textAlign: "center" },

  errorCard: {
    marginHorizontal: 16,
    borderRadius: 16,
    padding: 28,
    alignItems: "center",
    gap: 10,
  },
  errorText: { fontSize: 14, fontFamily: "Inter_400Regular", textAlign: "center" },
  retryBtn: { paddingHorizontal: 20, paddingVertical: 10, borderRadius: 12, marginTop: 4 },
  retryBtnText: { color: "#fff", fontFamily: "Inter_600SemiBold", fontSize: 14 },

  emptyCard: {
    marginHorizontal: 16,
    borderRadius: 20,
    padding: 28,
    alignItems: "center",
    gap: 8,
  },
  emptyEmoji: { fontSize: 36, marginBottom: 4 },
  emptyTitle: { fontSize: 18, fontFamily: "Inter_700Bold", textAlign: "center" },
  emptySubtitle: { fontSize: 13, fontFamily: "Inter_400Regular", textAlign: "center", lineHeight: 19, maxWidth: 280 },
  generateBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 8,
    paddingHorizontal: 24,
    paddingVertical: 13,
    borderRadius: 14,
  },
  generateBtnText: { color: "#fff", fontFamily: "Inter_600SemiBold", fontSize: 15 },

  reasonPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginHorizontal: 16,
    marginTop: 6,
    marginBottom: 2,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    alignSelf: "flex-start",
  },
  reasonText: { fontSize: 11, fontFamily: "Inter_500Medium", maxWidth: 260 },

  vibePresetRow: { paddingHorizontal: 16, gap: 8, marginBottom: 10 },
  vibePreset: {
    alignItems: "center",
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 14,
    borderWidth: 1,
    gap: 4,
    minWidth: 90,
  },
  vibePresetEmoji: { fontSize: 20 },
  vibePresetLabel: { fontSize: 11, fontFamily: "Inter_500Medium", textAlign: "center" },

  vibeInputRow: {
    flexDirection: "row",
    alignItems: "center",
    marginHorizontal: 16,
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 4,
    marginBottom: 12,
  },
  vibeInput: { flex: 1, fontSize: 14, fontFamily: "Inter_400Regular", paddingVertical: 10 },
  vibeGoBtn: {
    width: 38,
    height: 38,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },

  vibeResultHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginHorizontal: 16,
    marginBottom: 10,
    padding: 14,
    borderRadius: 14,
    gap: 12,
  },
  vibeResultName: { fontSize: 15, fontFamily: "Inter_700Bold", marginBottom: 3 },
  vibeResultDesc: { fontSize: 12, fontFamily: "Inter_400Regular", lineHeight: 17 },
  vibePlayAll: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
  },
  vibePlayAllText: { color: "#fff", fontFamily: "Inter_600SemiBold", fontSize: 12 },

  cardRow: { paddingHorizontal: 16, gap: 12 },
  trackCard: {
    width: 150,
    borderRadius: 14,
    overflow: "hidden",
  },
  trackCardThumb: { width: 150, height: 100, backgroundColor: "#282828" },
  trackCardInfo: { padding: 10, paddingBottom: 6 },
  trackCardName: { fontSize: 12, fontFamily: "Inter_600SemiBold", lineHeight: 16, marginBottom: 3 },
  trackCardArtist: { fontSize: 11, fontFamily: "Inter_400Regular" },
  trackCardPlay: {
    position: "absolute",
    top: 8,
    right: 8,
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
  },

  similarPrompt: {
    flexDirection: "row",
    alignItems: "center",
    marginHorizontal: 16,
    borderRadius: 14,
    borderWidth: 1,
    padding: 16,
    gap: 12,
  },
  similarEmoji: { fontSize: 22 },
  similarPromptText: { flex: 1, fontSize: 14, fontFamily: "Inter_500Medium" },

  statsCard: {
    marginHorizontal: 16,
    borderRadius: 16,
    padding: 20,
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 10,
  },
  statItem: { flex: 1, alignItems: "center" },
  statValue: { fontSize: 26, fontFamily: "Inter_700Bold" },
  statLabel: { fontSize: 11, fontFamily: "Inter_400Regular", marginTop: 3, textAlign: "center" },
  statDivider: { width: 1, height: 40, marginHorizontal: 8 },

  topArtistsCard: { marginHorizontal: 16, borderRadius: 16, padding: 16, marginBottom: 10 },
  topArtistsTitle: { fontSize: 14, fontFamily: "Inter_600SemiBold", marginBottom: 12 },
  artistRow: { flexDirection: "row", alignItems: "center", paddingVertical: 7, gap: 10 },
  artistRank: { fontSize: 12, fontFamily: "Inter_700Bold", width: 26 },
  artistName: { flex: 1, fontSize: 14, fontFamily: "Inter_500Medium" },
  artistCount: { fontSize: 12, fontFamily: "Inter_400Regular" },

  clearBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    marginHorizontal: 16,
    paddingVertical: 11,
    borderRadius: 12,
    borderWidth: 1,
  },
  clearBtnText: { fontSize: 12, fontFamily: "Inter_500Medium" },
});
