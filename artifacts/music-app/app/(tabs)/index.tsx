import { Feather } from "@expo/vector-icons";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import React, { useState } from "react";
import {
  ActivityIndicator,
  Dimensions,
  FlatList,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  useYoutubeTrending,
  useYoutubeSearch,
  useYoutubePlaylist,
} from "@workspace/api-client-react";
import type { YTTrack } from "@workspace/api-client-react";
import { TrackItem } from "@/components/TrackItem";
import { useColors } from "@/hooks/useColors";
import { usePlayer } from "@/contexts/PlayerContext";

const { width } = Dimensions.get("window");

function isYouTubePlaylistUrl(text: string): boolean {
  try {
    const u = new URL(text);
    return (
      (u.hostname.includes("youtube.com") || u.hostname.includes("youtu.be")) &&
      u.searchParams.has("list")
    );
  } catch {
    return false;
  }
}

function FeaturedBanner({ track, queue }: { track: YTTrack; queue: YTTrack[] }) {
  const colors = useColors();
  const { play } = usePlayer();
  const router = useRouter();

  return (
    <Pressable
      style={styles.banner}
      onPress={() =>
        play(track, queue)
          .then(() => router.push("/player"))
          .catch(() => null)
      }
    >
      <Image source={{ uri: track.thumbnail }} style={StyleSheet.absoluteFill} contentFit="cover" />
      <LinearGradient
        colors={["transparent", "rgba(0,0,0,0.35)", "rgba(15,15,15,0.95)"]}
        style={StyleSheet.absoluteFill}
      />
      <View style={styles.bannerInfo}>
        <Text style={styles.bannerChannel}>{track.artist.toUpperCase()}</Text>
        <Text style={styles.bannerTitle} numberOfLines={2}>{track.name}</Text>
        <View style={styles.bannerBtns}>
          <Pressable
            style={[styles.bannerBtn, { backgroundColor: colors.primary }]}
            onPress={() => play(track, queue).catch(() => null)}
          >
            <Feather name="play" size={16} color="#fff" />
            <Text style={styles.bannerBtnText}>Play</Text>
          </Pressable>
          <Pressable
            style={[styles.bannerBtn, { backgroundColor: "rgba(255,255,255,0.15)" }]}
            onPress={() => play(track, queue).catch(() => null)}
          >
            <Feather name="list" size={16} color="#fff" />
            <Text style={styles.bannerBtnText}>Queue All</Text>
          </Pressable>
        </View>
      </View>
    </Pressable>
  );
}

function PlaylistCard({ playlistUrl }: { playlistUrl: string }) {
  const colors = useColors();
  const { play } = usePlayer();
  const { data, isLoading, error } = useYoutubePlaylist(
    { url: playlistUrl },
    { query: { enabled: isYouTubePlaylistUrl(playlistUrl) } }
  );

  if (isLoading) {
    return (
      <View style={[styles.plCard, { backgroundColor: colors.card }]}>
        <ActivityIndicator color={colors.primary} />
        <Text style={[styles.plLoading, { color: colors.mutedForeground }]}>
          Loading playlist...
        </Text>
      </View>
    );
  }

  if (error || !data) {
    return (
      <View style={[styles.plCard, { backgroundColor: colors.card }]}>
        <Feather name="alert-circle" size={24} color={colors.primary} />
        <Text style={[styles.plError, { color: colors.mutedForeground }]}>
          Could not load playlist. Make sure it's a public YouTube playlist URL.
        </Text>
      </View>
    );
  }

  const tracks = data.tracks ?? [];

  return (
    <View style={{ marginBottom: 8 }}>
      <View style={styles.plHeader}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.sectionTitle, { color: colors.foreground }]}>
            {data.title}
          </Text>
          <Text style={[styles.plCount, { color: colors.mutedForeground }]}>
            {tracks.length} tracks
          </Text>
        </View>
        {tracks.length > 0 && (
          <Pressable
            style={[styles.playAllBtn, { backgroundColor: colors.primary }]}
            onPress={() => play(tracks[0]!, tracks.slice(1)).catch(() => null)}
          >
            <Feather name="play" size={14} color="#fff" />
            <Text style={styles.playAllText}>Play All</Text>
          </Pressable>
        )}
      </View>
      {tracks.map((track, i) => (
        <TrackItem
          key={track.id}
          track={track}
          queue={tracks.slice(i + 1)}
          showDownload
        />
      ))}
    </View>
  );
}

export default function HomeScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const [query, setQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const [playlistInput, setPlaylistInput] = useState("");
  const [submittedUrl, setSubmittedUrl] = useState("");
  const topPad = Platform.OS === "web" ? 67 : insets.top;

  const { data: trending, isLoading: trendingLoading } = useYoutubeTrending({ query: {} });

  const debouncedQ = query.length >= 2 ? query : "";
  const { data: searchResults, isLoading: searchLoading } = useYoutubeSearch(
    { q: debouncedQ || "music", limit: 30 },
    { query: { enabled: debouncedQ.length >= 2 } }
  );

  const showSearch = searching && debouncedQ.length >= 2;
  const showPlaylist = submittedUrl.length > 0;
  const trendingTracks = trending?.tracks ?? [];

  function handlePlaylistSubmit() {
    const trimmed = playlistInput.trim();
    if (!trimmed) return;
    if (!isYouTubePlaylistUrl(trimmed)) {
      setSubmittedUrl("__invalid__");
    } else {
      setSubmittedUrl(trimmed);
    }
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { paddingTop: topPad + 8 }]}>
        <View style={styles.headerTop}>
          <Text style={[styles.logo, { color: colors.foreground }]}>
            <Text style={{ color: colors.primary }}>FI</Text> MUSIC
          </Text>
          <View style={styles.headerIcons}>
            <Pressable hitSlop={10}>
              <Feather name="cast" size={22} color={colors.mutedForeground} />
            </Pressable>
            <Pressable hitSlop={10}>
              <Feather name="bell" size={22} color={colors.mutedForeground} />
            </Pressable>
          </View>
        </View>

        <Pressable
          style={[styles.searchBar, { backgroundColor: colors.card }]}
          onPress={() => setSearching(true)}
        >
          <Feather name="search" size={16} color={colors.mutedForeground} />
          {searching ? (
            <TextInput
              autoFocus
              style={[styles.searchInput, { color: colors.foreground }]}
              placeholder="Search YouTube music..."
              placeholderTextColor={colors.mutedForeground}
              value={query}
              onChangeText={setQuery}
              onBlur={() => { if (!query) setSearching(false); }}
              returnKeyType="search"
              autoCapitalize="none"
              autoCorrect={false}
            />
          ) : (
            <Text style={[styles.searchInput, { color: colors.mutedForeground }]}>
              Search YouTube music...
            </Text>
          )}
          {query.length > 0 && (
            <Pressable onPress={() => { setQuery(""); setSearching(false); }} hitSlop={8}>
              <Feather name="x" size={16} color={colors.mutedForeground} />
            </Pressable>
          )}
        </Pressable>
      </View>

      {showSearch ? (
        searchLoading ? (
          <View style={styles.centered}>
            <ActivityIndicator color={colors.primary} size="large" />
          </View>
        ) : (
          <FlatList
            data={searchResults?.tracks ?? []}
            keyExtractor={(t) => t.id}
            renderItem={({ item, index }) => (
              <TrackItem
                track={item}
                queue={searchResults?.tracks?.slice(index + 1) ?? []}
                showDownload
              />
            )}
            contentContainerStyle={{ paddingBottom: 160 }}
            keyboardShouldPersistTaps="handled"
            ListEmptyComponent={
              <View style={styles.centered}>
                <Feather name="music" size={36} color={colors.mutedForeground} />
                <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>No results</Text>
              </View>
            }
          />
        )
      ) : (
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{ paddingBottom: 160 }}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <View style={[styles.playlistSection, { backgroundColor: colors.card }]}>
            <View style={styles.plInputHeader}>
              <Feather name="youtube" size={20} color={colors.primary} />
              <Text style={[styles.plInputLabel, { color: colors.foreground }]}>
                Play a YouTube Playlist
              </Text>
            </View>
            <Text style={[styles.plInputHint, { color: colors.mutedForeground }]}>
              Paste any YouTube playlist or mix link below
            </Text>
            <View style={[styles.plInputRow, { backgroundColor: colors.background }]}>
              <TextInput
                style={[styles.plInput, { color: colors.foreground }]}
                placeholder="https://youtube.com/playlist?list=..."
                placeholderTextColor={colors.mutedForeground}
                value={playlistInput}
                onChangeText={(t) => {
                  setPlaylistInput(t);
                  if (submittedUrl) setSubmittedUrl("");
                }}
                returnKeyType="go"
                onSubmitEditing={handlePlaylistSubmit}
                autoCapitalize="none"
                autoCorrect={false}
              />
              {playlistInput.length > 0 && (
                <Pressable
                  style={[styles.plGoBtn, { backgroundColor: colors.primary }]}
                  onPress={handlePlaylistSubmit}
                >
                  <Feather name="arrow-right" size={18} color="#fff" />
                </Pressable>
              )}
            </View>
            {submittedUrl === "__invalid__" && (
              <Text style={[styles.plErrorMsg, { color: colors.primary }]}>
                ⚠️ Please paste a valid YouTube playlist URL (must contain ?list=...)
              </Text>
            )}
          </View>

          {showPlaylist && submittedUrl !== "__invalid__" && (
            <PlaylistCard playlistUrl={submittedUrl} />
          )}

          {!showPlaylist && (
            <>
              {trendingLoading ? (
                <View style={[styles.centered, { marginTop: 40 }]}>
                  <ActivityIndicator color={colors.primary} size="large" />
                </View>
              ) : (
                <>
                  {trendingTracks.length > 0 && (
                    <FeaturedBanner
                      track={trendingTracks[0]!}
                      queue={trendingTracks.slice(1)}
                    />
                  )}
                  <View style={styles.section}>
                    <Text style={[styles.sectionTitle, { color: colors.foreground }]}>
                      Trending Music
                    </Text>
                    {trendingTracks.slice(1).map((track, i) => (
                      <TrackItem
                        key={track.id}
                        track={track}
                        queue={trendingTracks.slice(i + 2)}
                        showDownload
                      />
                    ))}
                  </View>
                </>
              )}
            </>
          )}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    paddingHorizontal: 16,
    paddingBottom: 10,
    gap: 10,
  },
  headerTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  logo: {
    fontSize: 22,
    fontFamily: "Inter_700Bold",
    letterSpacing: 1,
  },
  headerIcons: {
    flexDirection: "row",
    gap: 16,
    alignItems: "center",
  },
  searchBar: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 24,
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 10,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    fontFamily: "Inter_400Regular",
  },
  banner: {
    height: width * 0.72,
    position: "relative",
    overflow: "hidden",
  },
  bannerInfo: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    padding: 18,
    gap: 6,
  },
  bannerChannel: {
    fontSize: 10,
    fontFamily: "Inter_600SemiBold",
    color: "rgba(255,255,255,0.65)",
    letterSpacing: 1.5,
  },
  bannerTitle: {
    fontSize: 22,
    fontFamily: "Inter_700Bold",
    color: "#fff",
    letterSpacing: -0.3,
  },
  bannerBtns: {
    flexDirection: "row",
    gap: 10,
    marginTop: 8,
  },
  bannerBtn: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 18,
    paddingVertical: 9,
    borderRadius: 24,
    gap: 7,
  },
  bannerBtnText: {
    color: "#fff",
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
  },
  playlistSection: {
    margin: 12,
    borderRadius: 12,
    padding: 16,
    gap: 10,
  },
  plInputHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  plInputLabel: {
    fontSize: 16,
    fontFamily: "Inter_600SemiBold",
  },
  plInputHint: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    marginTop: -4,
  },
  plInputRow: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 2,
    gap: 8,
  },
  plInput: {
    flex: 1,
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    paddingVertical: 10,
  },
  plGoBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  plErrorMsg: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
  },
  plCard: {
    margin: 12,
    borderRadius: 12,
    padding: 20,
    alignItems: "center",
    gap: 10,
  },
  plLoading: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
  },
  plError: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    textAlign: "center",
  },
  plHeader: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 8,
    gap: 12,
  },
  plCount: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    marginTop: 2,
  },
  playAllBtn: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    gap: 6,
  },
  playAllText: {
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
    color: "#fff",
  },
  section: { marginTop: 20 },
  sectionTitle: {
    fontSize: 18,
    fontFamily: "Inter_700Bold",
    marginBottom: 8,
    paddingHorizontal: 16,
  },
  centered: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingTop: 60,
    gap: 12,
  },
  emptyText: {
    fontSize: 15,
    fontFamily: "Inter_400Regular",
  },
});
