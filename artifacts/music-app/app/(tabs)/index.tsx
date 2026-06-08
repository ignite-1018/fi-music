import { Feather } from "@expo/vector-icons";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import React, { useRef, useState } from "react";
import {
  ActivityIndicator,
  Animated,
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
  useSpotifyFeatured,
  useSpotifySearch,
} from "@workspace/api-client-react";
import type { SpotifyAlbum, SpotifyTrack } from "@workspace/api-client-react";
import { TrackItem } from "@/components/TrackItem";
import { useColors } from "@/hooks/useColors";
import { usePlayer } from "@/contexts/PlayerContext";

const { width } = Dimensions.get("window");
const CHIPS = ["All", "Music", "New Releases", "Trending"];

function FeaturedBanner({ tracks }: { tracks: SpotifyTrack[] }) {
  const colors = useColors();
  const { play } = usePlayer();
  const router = useRouter();
  const featured = tracks[0];
  if (!featured) return null;
  const artUrl = featured.album.images[0]?.url;
  const artistName = featured.artists[0]?.name ?? "";

  return (
    <Pressable
      style={styles.bannerWrap}
      onPress={() => {
        play(featured, tracks.slice(1)).then(() => router.push("/player")).catch(() => null);
      }}
    >
      <Image source={{ uri: artUrl }} style={styles.bannerArt} contentFit="cover" />
      <LinearGradient
        colors={["transparent", "rgba(0,0,0,0.4)", "rgba(15,15,15,0.95)"]}
        style={StyleSheet.absoluteFill}
      />
      <View style={styles.bannerInfo}>
        <Text style={styles.bannerArtist}>{artistName.toUpperCase()}</Text>
        <Text style={styles.bannerTitle} numberOfLines={2}>{featured.name}</Text>
        <View style={styles.bannerActions}>
          <Pressable
            style={[styles.bannerPlayBtn, { backgroundColor: colors.primary }]}
            onPress={() => play(featured, tracks.slice(1)).catch(() => null)}
          >
            <Feather name="play" size={18} color="#fff" />
            <Text style={styles.bannerPlayText}>Play</Text>
          </Pressable>
          <Pressable style={[styles.bannerPlayBtn, { backgroundColor: "rgba(255,255,255,0.15)" }]}>
            <Feather name="radio" size={18} color="#fff" />
            <Text style={styles.bannerPlayText}>Radio</Text>
          </Pressable>
        </View>
      </View>
    </Pressable>
  );
}

function QuickPicksGrid({ tracks }: { tracks: SpotifyTrack[] }) {
  const colors = useColors();
  const { play } = usePlayer();
  const items = tracks.slice(1, 9);
  if (items.length === 0) return null;

  return (
    <View style={styles.section}>
      <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Quick picks</Text>
      <View style={styles.quickGrid}>
        {items.map((track, i) => {
          const artUrl = track.album.images[0]?.url;
          const artist = track.artists[0]?.name ?? "";
          const isLeft = i % 2 === 0;
          return (
            <Pressable
              key={track.id}
              style={({ pressed }) => [
                styles.quickItem,
                { backgroundColor: colors.card, opacity: pressed ? 0.7 : 1 },
              ]}
              onPress={() => play(track, tracks).catch(() => null)}
            >
              <Image source={{ uri: artUrl }} style={styles.quickArt} contentFit="cover" />
              <View style={styles.quickInfo}>
                <Text style={[styles.quickTitle, { color: colors.foreground }]} numberOfLines={1}>
                  {track.name}
                </Text>
                <Text style={[styles.quickArtist, { color: colors.mutedForeground }]} numberOfLines={1}>
                  {artist}
                </Text>
              </View>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

function AlbumRow({ albums }: { albums: SpotifyAlbum[] }) {
  const colors = useColors();
  if (albums.length === 0) return null;

  return (
    <View style={styles.section}>
      <Text style={[styles.sectionTitle, { color: colors.foreground }]}>New Releases</Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.albumScroll}
      >
        {albums.map((album) => {
          const artUrl = album.images[0]?.url;
          const artist = album.artists[0]?.name ?? "";
          return (
            <Pressable key={album.id} style={({ pressed }) => [{ opacity: pressed ? 0.7 : 1 }]}>
              <Image source={{ uri: artUrl }} style={styles.albumArt} contentFit="cover" />
              <Text style={[styles.albumName, { color: colors.foreground }]} numberOfLines={1}>
                {album.name}
              </Text>
              <Text style={[styles.albumArtist, { color: colors.mutedForeground }]} numberOfLines={1}>
                {artist}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

export default function HomeScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const [query, setQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const [activeChip, setActiveChip] = useState(0);
  const topPad = Platform.OS === "web" ? 67 : insets.top;

  const { data: featured, isLoading: featuredLoading } = useSpotifyFeatured({ query: {} });

  const debouncedQ = query.length >= 2 ? query : "";
  const { data: searchResults, isLoading: searchLoading } = useSpotifySearch(
    { q: debouncedQ || "a", type: "track", limit: 30 },
    { query: { enabled: debouncedQ.length >= 2 } }
  );

  const showSearch = searching && query.length >= 2;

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
            <Pressable hitSlop={10}>
              <Feather name="user" size={22} color={colors.mutedForeground} />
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
              placeholder="Search songs, artists..."
              placeholderTextColor={colors.mutedForeground}
              value={query}
              onChangeText={setQuery}
              onBlur={() => { if (!query) setSearching(false); }}
              returnKeyType="search"
              autoCapitalize="none"
              autoCorrect={false}
            />
          ) : (
            <Text style={[styles.searchPlaceholder, { color: colors.mutedForeground }]}>
              Search songs, artists...
            </Text>
          )}
          {query.length > 0 && (
            <Pressable onPress={() => { setQuery(""); setSearching(false); }} hitSlop={8}>
              <Feather name="x" size={16} color={colors.mutedForeground} />
            </Pressable>
          )}
        </Pressable>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chips}
        >
          {CHIPS.map((chip, i) => (
            <Pressable
              key={chip}
              style={[
                styles.chip,
                {
                  backgroundColor: i === activeChip ? colors.primary : colors.chip,
                },
              ]}
              onPress={() => setActiveChip(i)}
            >
              <Text
                style={[
                  styles.chipText,
                  { color: i === activeChip ? "#fff" : colors.mutedForeground },
                ]}
              >
                {chip}
              </Text>
            </Pressable>
          ))}
        </ScrollView>
      </View>

      {showSearch ? (
        <View style={{ flex: 1 }}>
          {searchLoading ? (
            <View style={styles.centered}>
              <ActivityIndicator color={colors.primary} size="large" />
            </View>
          ) : (searchResults?.tracks?.length ?? 0) === 0 ? (
            <View style={styles.centered}>
              <Feather name="music" size={40} color={colors.mutedForeground} />
              <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>No results found</Text>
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
              scrollEnabled={!!(searchResults?.tracks?.length ?? 0 > 0)}
            />
          )}
        </View>
      ) : featuredLoading ? (
        <View style={[styles.centered, { flex: 1 }]}>
          <ActivityIndicator color={colors.primary} size="large" />
        </View>
      ) : (
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{ paddingBottom: 160 }}
          showsVerticalScrollIndicator={false}
        >
          <FeaturedBanner tracks={featured?.featuredTracks ?? []} />
          <QuickPicksGrid tracks={featured?.featuredTracks ?? []} />
          <AlbumRow albums={featured?.newReleases ?? []} />

          {(featured?.featuredTracks?.length ?? 0) > 9 && (
            <View style={styles.section}>
              <Text style={[styles.sectionTitle, { color: colors.foreground }]}>
                Recommended
              </Text>
              {(featured?.featuredTracks ?? []).slice(9).map((track, i, arr) => (
                <TrackItem
                  key={track.id}
                  track={track}
                  queue={arr.slice(i + 1)}
                  showDownload
                />
              ))}
            </View>
          )}
        </ScrollView>
      )}
    </View>
  );
}

const BANNER_H = width * 0.85;

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    paddingHorizontal: 16,
    paddingBottom: 8,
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
  searchPlaceholder: {
    flex: 1,
    fontSize: 14,
    fontFamily: "Inter_400Regular",
  },
  chips: {
    gap: 8,
    paddingBottom: 4,
  },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 20,
  },
  chipText: {
    fontSize: 13,
    fontFamily: "Inter_500Medium",
  },
  bannerWrap: {
    height: BANNER_H,
    marginHorizontal: 0,
    overflow: "hidden",
    position: "relative",
  },
  bannerArt: {
    ...StyleSheet.absoluteFillObject,
  },
  bannerInfo: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    padding: 20,
    gap: 6,
  },
  bannerArtist: {
    fontSize: 11,
    fontFamily: "Inter_600SemiBold",
    color: "rgba(255,255,255,0.7)",
    letterSpacing: 1.5,
  },
  bannerTitle: {
    fontSize: 26,
    fontFamily: "Inter_700Bold",
    color: "#fff",
    letterSpacing: -0.5,
  },
  bannerActions: {
    flexDirection: "row",
    gap: 10,
    marginTop: 8,
  },
  bannerPlayBtn: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 24,
    gap: 8,
  },
  bannerPlayText: {
    color: "#fff",
    fontSize: 14,
    fontFamily: "Inter_600SemiBold",
  },
  section: {
    marginTop: 28,
  },
  sectionTitle: {
    fontSize: 18,
    fontFamily: "Inter_700Bold",
    marginBottom: 14,
    paddingHorizontal: 16,
  },
  quickGrid: {
    paddingHorizontal: 12,
    gap: 4,
  },
  quickItem: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 6,
    overflow: "hidden",
    marginBottom: 4,
    gap: 0,
  },
  quickArt: {
    width: 56,
    height: 56,
    backgroundColor: "#282828",
  },
  quickInfo: {
    flex: 1,
    paddingHorizontal: 12,
    gap: 3,
  },
  quickTitle: {
    fontSize: 14,
    fontFamily: "Inter_500Medium",
  },
  quickArtist: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
  },
  albumScroll: {
    paddingHorizontal: 16,
    gap: 14,
  },
  albumArt: {
    width: 130,
    height: 130,
    borderRadius: 4,
    backgroundColor: "#282828",
    marginBottom: 8,
  },
  albumName: {
    fontSize: 13,
    fontFamily: "Inter_500Medium",
    maxWidth: 130,
  },
  albumArtist: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    maxWidth: 130,
    marginTop: 2,
  },
  centered: {
    justifyContent: "center",
    alignItems: "center",
    gap: 12,
    paddingTop: 80,
  },
  emptyText: {
    fontSize: 16,
    fontFamily: "Inter_400Regular",
  },
});
