import { Feather } from "@expo/vector-icons";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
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
  const { currentTrack, isPlaying, isLoading, pause, resume } = usePlayer();
  const slideAnim = useRef(new Animated.Value(80)).current;

  useEffect(() => {
    Animated.spring(slideAnim, {
      toValue: currentTrack ? 0 : 80,
      useNativeDriver: true,
      tension: 80,
      friction: 10,
    }).start();
  }, [!!currentTrack]);

  if (!currentTrack) return null;

  const artUrl = currentTrack.album.images[0]?.url;
  const artistName = currentTrack.artists.map((a) => a.name).join(", ");

  const bottomOffset = Platform.OS === "web" ? 84 : 83;

  return (
    <Animated.View
      style={[
        styles.wrapper,
        {
          bottom: bottomOffset,
          transform: [{ translateY: slideAnim }],
        },
      ]}
    >
      <Pressable
        style={styles.container}
        onPress={() => router.push("/player")}
      >
        <LinearGradient
          colors={["#1a1a1a", "#111111"]}
          style={StyleSheet.absoluteFill}
        />
        <View style={[styles.progress]} />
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
            isPlaying ? pause() : resume();
          }}
          style={styles.btn}
          hitSlop={12}
        >
          {isLoading ? (
            <Feather name="loader" size={22} color={colors.foreground} />
          ) : (
            <Feather name={isPlaying ? "pause" : "play"} size={22} color={colors.foreground} />
          )}
        </Pressable>
        <Pressable
          onPress={(e) => {
            e.stopPropagation?.();
          }}
          style={styles.btn}
          hitSlop={12}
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
    left: 8,
    right: 8,
    zIndex: 100,
  },
  container: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    overflow: "hidden",
    gap: 12,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
  },
  progress: {
    position: "absolute",
    bottom: 0,
    left: 0,
    height: 2,
    width: "40%",
    backgroundColor: "#1DB954",
  },
  art: {
    width: 40,
    height: 40,
    borderRadius: 6,
    backgroundColor: "#282828",
  },
  info: {
    flex: 1,
    gap: 2,
  },
  title: {
    fontSize: 14,
    fontFamily: "Inter_500Medium",
  },
  artist: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
  },
  btn: {
    padding: 4,
  },
});
