import { Feather } from "@expo/vector-icons";
import { Image } from "expo-image";
import React from "react";
import {
  Alert,
  FlatList,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { YTTrack } from "@workspace/api-client-react";
import type { DownloadedTrack } from "@/contexts/LibraryContext";
import { useLibrary } from "@/contexts/LibraryContext";
import { usePlayer } from "@/contexts/PlayerContext";
import { useColors } from "@/hooks/useColors";

function DownloadItem({
  item,
  allTracks,
}: {
  item: DownloadedTrack;
  allTracks: YTTrack[];
}) {
  const colors = useColors();
  const { playFromUri, currentTrack } = usePlayer();
  const { deleteDownload } = useLibrary();
  const isActive = currentTrack?.id === item.track.id;

  function confirmDelete() {
    Alert.alert("Remove Download", `Remove "${item.track.name}"?`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Remove",
        style: "destructive",
        onPress: () => deleteDownload(item.track.id).catch(() => null),
      },
    ]);
  }

  return (
    <Pressable
      style={({ pressed }) => [styles.item, { opacity: pressed ? 0.7 : 1 }]}
      onPress={() => playFromUri(item.track, item.localUri).catch(() => null)}
    >
      <Image source={{ uri: item.track.thumbnail }} style={styles.art} contentFit="cover" />
      <View style={styles.info}>
        <Text
          style={[styles.trackTitle, { color: isActive ? colors.primary : colors.foreground }]}
          numberOfLines={1}
        >
          {item.track.name}
        </Text>
        <Text style={[styles.artist, { color: colors.mutedForeground }]} numberOfLines={1}>
          {item.track.artist}
        </Text>
      </View>
      <Pressable onPress={confirmDelete} hitSlop={10}>
        <Feather name="trash-2" size={18} color={colors.mutedForeground} />
      </Pressable>
    </Pressable>
  );
}

export default function DownloadsScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { downloadedTracks } = useLibrary();
  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const allTracks = downloadedTracks.map((d) => d.track);

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { paddingTop: topPad + 12 }]}>
        <Text style={[styles.title, { color: colors.foreground }]}>Downloads</Text>
        <Text style={[styles.subtitle, { color: colors.mutedForeground }]}>
          {downloadedTracks.length} {downloadedTracks.length === 1 ? "track" : "tracks"} saved offline
        </Text>
      </View>

      {downloadedTracks.length === 0 ? (
        <View style={styles.empty}>
          <Feather name="download" size={48} color={colors.mutedForeground} />
          <Text style={[styles.emptyTitle, { color: colors.foreground }]}>
            No downloads yet
          </Text>
          <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>
            Tap the download icon on any track to save it for offline listening
          </Text>
        </View>
      ) : (
        <FlatList
          data={downloadedTracks}
          keyExtractor={(d) => d.track.id}
          renderItem={({ item }) => (
            <DownloadItem item={item} allTracks={allTracks} />
          )}
          contentContainerStyle={{ paddingBottom: 160 }}
          showsVerticalScrollIndicator={false}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    paddingHorizontal: 16,
    paddingBottom: 12,
    gap: 4,
  },
  title: {
    fontSize: 28,
    fontFamily: "Inter_700Bold",
    letterSpacing: -0.5,
  },
  subtitle: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
  },
  item: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 8,
    gap: 12,
  },
  art: {
    width: 52,
    height: 52,
    borderRadius: 4,
    backgroundColor: "#282828",
  },
  info: {
    flex: 1,
    gap: 3,
  },
  trackTitle: {
    fontSize: 14,
    fontFamily: "Inter_500Medium",
  },
  artist: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
  },
  empty: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 40,
  },
  emptyTitle: {
    fontSize: 20,
    fontFamily: "Inter_600SemiBold",
    textAlign: "center",
    marginTop: 8,
  },
  emptyText: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    textAlign: "center",
    lineHeight: 20,
  },
});
