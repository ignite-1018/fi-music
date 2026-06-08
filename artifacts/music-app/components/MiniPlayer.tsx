import { Feather } from "@expo/vector-icons";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import React, { useEffect, useRef } from "react";
import {
  Animated,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { usePlayer } from "@/contexts/PlayerContext";
import { useColors } from "@/hooks/useColors";

export function MiniPlayer() {
  const colors = useColors();
  const router = useRouter();
  const { currentTrack, isPlaying, isLoading, pause, resume, next, position, duration } =
    usePlayer();
  const slideAnim = useRef(new Animated.Value(70)).current;

  useEffect(() => {
    Animated.spring(slideAnim, {
      toValue: currentTrack ? 0 : 70,
      useNativeDriver: true,
      tension: 80,
      friction: 10,
    }).start();
  }, [!!currentTrack]);

  if (!currentTrack) return null;

  const artUrl = currentTrack.album.images[0]?.url;
  const artistName = currentTrack.artists.map((a) => a.name).join(", ");
  const progressPct = duration > 0 ? (position / duration) * 100 : 0;
  const bottomOffset = Platform.OS === "web" ? 84 : 62;

  return (
    <Animated.View
      style={[
        styles.wrapper,
        { bottom: bottomOffset, transform: [{ translateY: slideAnim }] },
      ]}
    >
      <Pressable onPress={() => router.push("/player")} style={styles.container}>
        <View style={[StyleSheet.absoluteFill, styles.bg, { backgroundColor: colors.card }]} />
        <View style={styles.progressBar}>
          <View
            style={[
              styles.progressFill,
              { width: `${progressPct}%`, backgroundColor: colors.primary },
            ]}
          />
        </View>
        <Image source={{ uri: artUrl }} style={styles.art} contentFit="cover" />
        <View style={styles.info}>
          <Text style={[styles.title, { color: colors.foreground }]} numberOfLines={1}>
            {currentTrack.name}
          </Text>
          <Text style={[styles.artist, { color: colors.mutedForeground }]} numberOfLines={1}>
            {artistName}
          </Text>
        </View>
        <Pressable
          onPress={(e) => {
            e.stopPropagation?.();
            isPlaying ? pause().catch(() => null) : resume().catch(() => null);
          }}
          style={styles.ctrl}
          hitSlop={14}
        >
          <Feather
            name={isLoading ? "loader" : isPlaying ? "pause" : "play"}
            size={24}
            color={colors.foreground}
          />
        </Pressable>
        <Pressable
          onPress={(e) => {
            e.stopPropagation?.();
            next().catch(() => null);
          }}
          style={styles.ctrl}
          hitSlop={14}
        >
          <Feather name="skip-forward" size={22} color={colors.foreground} />
        </Pressable>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: "absolute",
    left: 0,
    right: 0,
    zIndex: 100,
  },
  container: {
    flexDirection: "row",
    alignItems: "center",
    paddingRight: 12,
    gap: 12,
    overflow: "hidden",
  },
  bg: {
    borderTopWidth: 1,
    borderTopColor: "rgba(255,255,255,0.08)",
  },
  progressBar: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: 2,
    backgroundColor: "rgba(255,255,255,0.1)",
  },
  progressFill: {
    height: "100%",
  },
  art: {
    width: 56,
    height: 56,
    backgroundColor: "#282828",
  },
  info: {
    flex: 1,
    gap: 3,
  },
  title: {
    fontSize: 14,
    fontFamily: "Inter_500Medium",
  },
  artist: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
  },
  ctrl: { padding: 4 },
});
