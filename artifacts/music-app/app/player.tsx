import { Feather } from "@expo/vector-icons";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import React from "react";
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
const ART_SIZE = width - 48;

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
      <View style={[styles.container, { backgroundColor: colors.background, paddingTop: topPad }]}>
        <Pressable onPress={() => router.back()} style={styles.backBtn}>
          <Feather name="chevron-down" size={28} color={colors.mutedForeground} />
        </Pressable>
        <View style={styles.centered}>
          <Text style={{ color: colors.mutedForeground }}>Nothing playing right now</Text>
        </View>
      </View>
    );
  }

  const artUrl = currentTrack.album.images[0]?.url;
  const artistName = currentTrack.artists.map((a) => a.name).join(", ");
  const albumName = currentTrack.album.name;
  const liked = isLiked(currentTrack.id);
  const downloaded = isDownloaded(currentTrack.id);
  const isDownloading = downloadProgress[currentTrack.id] !== undefined;
  const progressPct = duration > 0 ? position / duration : 0;

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <Image source={{ uri: artUrl }} style={StyleSheet.absoluteFill} contentFit="cover" blurRadius={60} />
      <LinearGradient
        colors={["rgba(0,0,0,0.5)", "rgba(15,15,15,0.9)", "#0f0f0f"]}
        style={StyleSheet.absoluteFill}
        locations={[0, 0.5, 0.8]}
      />

      <View style={[styles.inner, { paddingTop: topPad + 8, paddingBottom: botPad + 16 }]}>
        <View style={styles.topBar}>
          <Pressable onPress={() => router.back()} hitSlop={12} style={styles.iconBtn}>
            <Feather name="chevron-down" size={28} color={colors.foreground} />
          </Pressable>
          <View style={styles.topCenter}>
            <Text style={[styles.nowLabel, { color: colors.mutedForeground }]}>NOW PLAYING</Text>
            <Text style={[styles.albumLabel, { color: colors.foreground }]} numberOfLines={1}>
              {albumName}
            </Text>
          </View>
          <Pressable hitSlop={12} style={styles.iconBtn}>
            <Feather name="more-vertical" size={24} color={colors.foreground} />
          </Pressable>
        </View>

        <View style={styles.artContainer}>
          <Image
            source={{ uri: artUrl }}
            style={[styles.art, { width: ART_SIZE, height: ART_SIZE }]}
            contentFit="cover"
          />
        </View>

        <View style={styles.trackRow}>
          <View style={styles.trackText}>
            <Text style={[styles.trackName, { color: colors.foreground }]} numberOfLines={1}>
              {currentTrack.name}
            </Text>
            <Text style={[styles.artistName, { color: colors.mutedForeground }]} numberOfLines={1}>
              {artistName}
            </Text>
          </View>
          <Pressable onPress={() => toggleLike(currentTrack)} hitSlop={12}>
            <Feather name="heart" size={24} color={liked ? colors.primary : colors.mutedForeground} />
          </Pressable>
        </View>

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
                  { width: `${Math.min(100, progressPct * 100)}%`, backgroundColor: colors.primary },
                ]}
              />
            </View>
            <View
              style={[
                styles.progressThumb,
                {
                  left: `${Math.min(100, progressPct * 100)}%`,
                  backgroundColor: "#fff",
                },
              ]}
            />
          </Pressable>
          <View style={styles.timeRow}>
            <Text style={[styles.time, { color: colors.mutedForeground }]}>{formatMs(position)}</Text>
            <Text style={[styles.time, { color: colors.mutedForeground }]}>{formatMs(duration)}</Text>
          </View>
        </View>

        <View style={styles.controls}>
          <Pressable hitSlop={12} onPress={() => prev().catch(() => null)}>
            <Feather name="skip-back" size={30} color={colors.foreground} />
          </Pressable>
          <Pressable
            style={[styles.playBtn, { backgroundColor: colors.primary }]}
            onPress={() => (isPlaying ? pause() : resume()).catch(() => null)}
          >
            {isLoading ? (
              <ActivitySpinner color="#fff" />
            ) : (
              <Feather name={isPlaying ? "pause" : "play"} size={30} color="#fff" />
            )}
          </Pressable>
          <Pressable hitSlop={12} onPress={() => next().catch(() => null)}>
            <Feather name="skip-forward" size={30} color={colors.foreground} />
          </Pressable>
        </View>

        <View style={styles.extras}>
          <Pressable hitSlop={12}>
            <Feather name="shuffle" size={20} color={colors.mutedForeground} />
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
          <Pressable hitSlop={12}>
            <Feather name="repeat" size={20} color={colors.mutedForeground} />
          </Pressable>
          <Pressable hitSlop={12}>
            <Feather name="share-2" size={20} color={colors.mutedForeground} />
          </Pressable>
        </View>
      </View>
    </View>
  );
}

function ActivitySpinner({ color }: { color: string }) {
  const anim = React.useRef(new (require("react-native").Animated).Value(0)).current;
  React.useEffect(() => {
    (require("react-native").Animated).loop(
      (require("react-native").Animated).timing(anim, {
        toValue: 1,
        duration: 800,
        useNativeDriver: false,
      })
    ).start();
  }, []);
  return <Feather name="loader" size={30} color={color} />;
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  inner: {
    flex: 1,
    paddingHorizontal: 24,
    gap: 0,
  },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 20,
  },
  topCenter: { alignItems: "center", flex: 1 },
  nowLabel: {
    fontSize: 10,
    fontFamily: "Inter_600SemiBold",
    letterSpacing: 2,
  },
  albumLabel: {
    fontSize: 13,
    fontFamily: "Inter_500Medium",
    marginTop: 2,
  },
  iconBtn: { padding: 4 },
  backBtn: { padding: 4, alignSelf: "flex-start" },
  artContainer: {
    alignItems: "center",
    marginBottom: 24,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 16 },
    shadowOpacity: 0.6,
    shadowRadius: 32,
    elevation: 20,
  },
  art: {
    borderRadius: 8,
    backgroundColor: "#282828",
  },
  trackRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 18,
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
  progressArea: { marginBottom: 24 },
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
    gap: 40,
    marginBottom: 28,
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
  centered: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
});
