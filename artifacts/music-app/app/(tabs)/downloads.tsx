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
import type { DownloadedTrack } from "@/contexts/LibraryContext";
import { useLibrary } from "@/contexts/LibraryContext";
import { usePlayer } from "@/contexts/PlayerContext";
import { useColors } from "@/hooks/useColors";

function formatDuration(ms: number) {
  const s = Math.floor(ms / 1000);
  const m = Math.floor(s / 60);
  const sec = s % 60;
  return `${m}:${sec.toString().padStart(2, "0")}`;
}

function DownloadItem({ item, onDelete }: { item: DownloadedTrack; onDelete: () => void }) {
  const colors = useColors();
  const { playFromUri, currentTrack } = usePlayer();
  const isActive = currentTrack?.id === item.track.id;
  const artUrl = item.track.album.images[0]?.url;
  const artistName = item.track.artists.map((a) => a.name).join(", ");

  return (
    <Pressable
      style={({ pressed }) => [
        styles.row,
        { opacity: pressed ? 0.7 : 1 },
      ]}
      onPress={() => playFromUri(item.track, item.localUri)}
    >
      <Image source={{ uri: artUrl }} style={styles.art} contentFit="cover" />
      <View style={styles.info}>
        <Text
          style={[
            styles.trackTitle,
            { color: isActive ? colors.primary : colors.foreground },
          ]}
          numberOfLines={1}
        >
          {item.track.name}
        </Text>
        <Text style={[styles.artist, { color: colors.mutedForeground }]} numberOfLines={1}>
          {artistName}
        </Text>
      </View>
      <Text style={[styles.dur, { color: colors.mutedForeground }]}>
        {formatDuration(item.track.durationMs)}
      </Text>
      <Pressable onPress={onDelete} hitSlop={10} style={styles.delBtn}>
        <Feather name="trash-2" size={16} color={colors.mutedForeground} />
      </Pressable>
    </Pressable>
  );
}

export default function DownloadsScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { downloadedTracks, deleteDownload } = useLibrary();
  const topPad = Platform.OS === "web" ? 67 : insets.top;

  const handleDelete = (id: string, name: string) => {
    Alert.alert("Delete Download", `Remove "${name}" from downloads?`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: () => deleteDownload(id).catch(() => null),
      },
    ]);
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { paddingTop: topPad + 12 }]}>
        <Text style={[styles.title, { color: colors.foreground }]}>Downloads</Text>
        <Text style={[styles.subtitle, { color: colors.mutedForeground }]}>
          {downloadedTracks.length} {downloadedTracks.length === 1 ? "song" : "songs"} available offline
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
            <DownloadItem
              item={item}
              onDelete={() => handleDelete(item.track.id, item.track.name)}
            />
          )}
          contentContainerStyle={{ paddingBottom: 160 }}
          scrollEnabled={downloadedTracks.length > 0}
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
  row: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 10,
    paddingHorizontal: 16,
    gap: 12,
  },
  art: {
    width: 52,
    height: 52,
    borderRadius: 6,
    backgroundColor: "#282828",
  },
  info: {
    flex: 1,
    gap: 3,
  },
  trackTitle: {
    fontSize: 15,
    fontFamily: "Inter_500Medium",
  },
  artist: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
  },
  dur: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
  },
  delBtn: { padding: 4 },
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
