import { Feather } from "@expo/vector-icons";
import { Image } from "expo-image";
import React, { useState } from "react";
import {
  ActivityIndicator,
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
import { AlbumCard } from "@/components/AlbumCard";
import { TrackItem } from "@/components/TrackItem";
import { useColors } from "@/hooks/useColors";
import { usePlayer } from "@/contexts/PlayerContext";

export default function HomeScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const [query, setQuery] = useState("");
  const [searchFocused, setSearchFocused] = useState(false);
  const { play } = usePlayer();

  const topPad = Platform.OS === "web" ? 67 : insets.top;

  const { data: featured, isLoading: featuredLoading } = useSpotifyFeatured({
    query: {},
  });

  const debouncedQuery = query.length >= 2 ? query : "";
  const { data: searchResults, isLoading: searchLoading } = useSpotifySearch(
    debouncedQuery,
    { type: "track", limit: 30 },
    { query: { enabled: debouncedQuery.length >= 2 } }
  );

  const showSearch = searchFocused && query.length >= 2;

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { paddingTop: topPad + 12 }]}>
        <Text style={[styles.logo, { color: colors.foreground }]}>spotube</Text>
        <View style={[styles.searchBar, { backgroundColor: colors.secondary }]}>
          <Feather name="search" size={16} color={colors.mutedForeground} />
          <TextInput
            style={[styles.searchInput, { color: colors.foreground }]}
            placeholder="Artists, songs, or podcasts"
            placeholderTextColor={colors.mutedForeground}
            value={query}
            onChangeText={setQuery}
            onFocus={() => setSearchFocused(true)}
            onBlur={() => setSearchFocused(false)}
            returnKeyType="search"
            autoCapitalize="none"
            autoCorrect={false}
          />
          {query.length > 0 && (
            <Pressable onPress={() => setQuery("")} hitSlop={8}>
              <Feather name="x" size={16} color={colors.mutedForeground} />
            </Pressable>
          )}
        </View>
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
      ) : (
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{ paddingBottom: 160 }}
          showsVerticalScrollIndicator={false}
        >
          {featuredLoading ? (
            <View style={[styles.centered, { height: 300 }]}>
              <ActivityIndicator color={colors.primary} size="large" />
            </View>
          ) : (
            <>
              {(featured?.newReleases?.length ?? 0) > 0 && (
                <View style={styles.section}>
                  <Text style={[styles.sectionTitle, { color: colors.foreground }]}>
                    New Releases
                  </Text>
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.albumRow}
                  >
                    {featured!.newReleases.map((album) => (
                      <AlbumCard key={album.id} album={album} />
                    ))}
                  </ScrollView>
                </View>
              )}

              {(featured?.featuredTracks?.length ?? 0) > 0 && (
                <View style={styles.section}>
                  <Text style={[styles.sectionTitle, { color: colors.foreground }]}>
                    Top Global
                  </Text>
                  {featured!.featuredTracks.map((track, i) => (
                    <TrackItem
                      key={track.id}
                      track={track}
                      queue={featured!.featuredTracks.slice(i + 1)}
                      showDownload
                    />
                  ))}
                </View>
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
    paddingBottom: 12,
    gap: 12,
  },
  logo: {
    fontSize: 24,
    fontFamily: "Inter_700Bold",
    letterSpacing: -0.5,
  },
  searchBar: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    fontFamily: "Inter_400Regular",
  },
  section: { marginTop: 24 },
  sectionTitle: {
    fontSize: 20,
    fontFamily: "Inter_700Bold",
    marginBottom: 12,
    paddingHorizontal: 16,
  },
  albumRow: { paddingHorizontal: 16, gap: 16 },
  centered: {
    flex: 1,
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
