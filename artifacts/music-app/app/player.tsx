import { Feather } from "@expo/vector-icons";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import React, { useCallback } from "react";
import {
  Dimensions,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useLibrary } from "@/contexts/LibraryContext";
import { usePlayer } from "@/contexts/PlayerContext";
import { useColors } from "@/hooks/useColors";

const { width } = Dimensions.get("window");
const ART_SIZE = width - 64;

function formatMs(ms: number) {
  const s = Math.floor(ms / 1000);
  const m = Math.floor(s / 60);
  const sec = s % 60;
  return `${m}:${sec.toString().padStart(2, "0")}`;
}

export default function PlayerScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { currentTrack, isPlaying, isLoading, position, duration, pause, resume, next, prev, seekTo } =
    usePlayer();
  const { isLiked, toggleLike, isDownloaded, downloadProgress, downloadTrack } = useLibrary();

  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const botPad = Platform.OS === "web" ? 34 : insets.bottom;

  if (!currentTrack) {
    return (
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <Text style={{ color: colors.mutedForeground }}>No track playing</Text>
      </View>
    );
  }

  const artUrl = currentTrack.album.images[0]?.url;
  const artistName = currentTrack.artists.map((a) => a.name).join(", ");
  const liked = isLiked(currentTrack.id);
  const downloaded = isDownloaded(currentTrack.id);
  const progress = downloadProgress[currentTrack.id];
  const isDownloading = progress !== undefined;

  const progressPct = duration > 0 ? position / duration : 0;

  return (
    <View style={[styles.container, { backgroundColor: colors.background, paddingTop: topPad, paddingBottom: botPad }]}>
      <LinearGradient
        colors={["rgba(29,185,84,0.15)", "transparent"]}
        style={[StyleSheet.absoluteFill, { height: 300 }]}
      />

      <View style={styles.topBar}>
        <Pressable onPress={() => router.back()} hitSlop={12} style={styles.iconBtn}>
          <Feather name="chevron-down" size={26} color={colors.foreground} />
        </Pressable>
        <Text style={[styles.nowPlaying, { color: colors.mutedForeground }]}>NOW PLAYING</Text>
        <Pressable hitSlop={12} style={styles.iconBtn}>
          <Feather name="more-horizontal" size={24} color={colors.foreground} />
        </Pressable>
      </View>

      <View style={styles.artContainer}>
        <Image
          source={{ uri: artUrl }}
          style={[styles.art, { width: ART_SIZE, height: ART_SIZE }]}
          contentFit="cover"
        />
      </View>

      <View style={styles.trackInfo}>
        <View style={styles.trackText}>
          <Text style={[styles.trackName, { color: colors.foreground }]} numberOfLines={1}>
            {currentTrack.name}
          </Text>
          <Text style={[styles.artistName, { color: colors.mutedForeground }]} numberOfLines={1}>
            {artistName}
          </Text>
        </View>
        <Pressable onPress={() => toggleLike(currentTrack)} hitSlop={12}>
          <Feather
            name="heart"
            size={24}
            color={liked ? colors.primary : colors.mutedForeground}
          />
        </Pressable>
      </View>

      <View style={styles.progressArea}>
        <Pressable
          style={styles.progressBarTrack}
          onPress={(e) => {
            const ratio = e.nativeEvent.locationX / (width - 64);
            seekTo(Math.floor(ratio * duration)).catch(() => null);
          }}
        >
          <View style={[styles.progressBarBg, { backgroundColor: colors.secondary }]}>
            <View
              style={[
                styles.progressBarFill,
                { width: `${progressPct * 100}%`, backgroundColor: colors.primary },
              ]}
            />
          </View>
        </Pressable>
        <View style={styles.timeRow}>
          <Text style={[styles.time, { color: colors.mutedForeground }]}>{formatMs(position)}</Text>
          <Text style={[styles.time, { color: colors.mutedForeground }]}>{formatMs(duration)}</Text>
        </View>
      </View>

      <View style={styles.controls}>
        <Pressable onPress={() => prev().catch(() => null)} hitSlop={12}>
          <Feather name="skip-back" size={28} color={colors.foreground} />
        </Pressable>
        <Pressable
          style={[styles.playBtn, { backgroundColor: colors.primary }]}
          onPress={() => (isPlaying ? pause() : resume()).catch(() => null)}
        >
          {isLoading ? (
            <Feather name="loader" size={28} color={colors.primaryForeground} />
          ) : (
            <Feather
              name={isPlaying ? "pause" : "play"}
              size={28}
              color={colors.primaryForeground}
            />
          )}
        </Pressable>
        <Pressable onPress={() => next().catch(() => null)} hitSlop={12}>
          <Feather name="skip-forward" size={28} color={colors.foreground} />
        </Pressable>
      </View>

      <View style={styles.bottomActions}>
        <Pressable
          hitSlop={12}
          onPress={() => {
            if (!downloaded && !isDownloading) downloadTrack(currentTrack).catch(() => null);
          }}
        >
          <Feather
            name={downloaded ? "check-circle" : isDownloading ? "loader" : "download"}
            size={22}
            color={downloaded ? colors.primary : colors.mutedForeground}
          />
        </Pressable>
        <Pressable hitSlop={12}>
          <Feather name="share-2" size={22} color={colors.mutedForeground} />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: 32,
  },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 24,
  },
  nowPlaying: {
    fontSize: 11,
    fontFamily: "Inter_600SemiBold",
    letterSpacing: 1.5,
  },
  iconBtn: { padding: 4 },
  artContainer: {
    alignItems: "center",
    marginBottom: 28,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.5,
    shadowRadius: 24,
    elevation: 12,
  },
  art: {
    borderRadius: 12,
    backgroundColor: "#282828",
  },
  trackInfo: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 20,
    gap: 16,
  },
  trackText: { flex: 1 },
  trackName: {
    fontSize: 22,
    fontFamily: "Inter_700Bold",
    letterSpacing: -0.5,
    marginBottom: 4,
  },
  artistName: {
    fontSize: 15,
    fontFamily: "Inter_400Regular",
  },
  progressArea: { marginBottom: 20 },
  progressBarTrack: { paddingVertical: 8 },
  progressBarBg: {
    height: 4,
    borderRadius: 2,
    overflow: "hidden",
  },
  progressBarFill: {
    height: "100%",
    borderRadius: 2,
  },
  timeRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 6,
  },
  time: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
  },
  controls: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 36,
    marginBottom: 28,
  },
  playBtn: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: "center",
    justifyContent: "center",
  },
  bottomActions: {
    flexDirection: "row",
    justifyContent: "center",
    gap: 40,
  },
});
