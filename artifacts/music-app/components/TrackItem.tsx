import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { Image } from "expo-image";
import React from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import type { YTTrack } from "@workspace/api-client-react";
import { useLibrary } from "@/contexts/LibraryContext";
import { usePlayer } from "@/contexts/PlayerContext";
import { useColors } from "@/hooks/useColors";

interface TrackItemProps {
  track: YTTrack;
  queue?: YTTrack[];
  showDownload?: boolean;
  onLongPress?: () => void;
}

function formatDuration(ms: number) {
  if (!ms) return "";
  const s = Math.floor(ms / 1000);
  const m = Math.floor(s / 60);
  const sec = s % 60;
  return `${m}:${sec.toString().padStart(2, "0")}`;
}

export function TrackItem({ track, queue = [], showDownload = false, onLongPress }: TrackItemProps) {
  const colors = useColors();
  const { play, currentTrack, isLoading } = usePlayer();
  const { isLiked, toggleLike, isDownloaded, downloadProgress, downloadTrack } = useLibrary();

  const isActive = currentTrack?.id === track.id;
  const liked = isLiked(track.id);
  const downloaded = isDownloaded(track.id);
  const progress = downloadProgress[track.id];
  const isDownloading = progress !== undefined;

  const handleDownload = async () => {
    if (downloaded || isDownloading) return;
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    downloadTrack(track).catch(() => null);
  };

  const styles = StyleSheet.create({
    row: {
      flexDirection: "row",
      alignItems: "center",
      paddingVertical: 8,
      paddingHorizontal: 16,
      gap: 12,
    },
    artWrap: {
      position: "relative",
    },
    art: {
      width: 52,
      height: 52,
      borderRadius: 4,
      backgroundColor: colors.muted,
    },
    activeBar: {
      position: "absolute",
      bottom: 0,
      left: 0,
      right: 0,
      height: 2,
      backgroundColor: colors.primary,
      borderRadius: 1,
    },
    info: {
      flex: 1,
      gap: 3,
    },
    title: {
      fontSize: 14,
      fontFamily: "Inter_500Medium",
      color: isActive ? colors.primary : colors.foreground,
    },
    sub: {
      fontSize: 12,
      color: colors.mutedForeground,
      fontFamily: "Inter_400Regular",
    },
    actions: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
    },
    dur: {
      fontSize: 11,
      color: colors.mutedForeground,
      fontFamily: "Inter_400Regular",
      minWidth: 32,
      textAlign: "right",
    },
  });

  return (
    <Pressable
      style={({ pressed }) => [styles.row, { opacity: pressed ? 0.7 : 1 }]}
      onPress={() => play(track, queue).catch(() => null)}
      onLongPress={onLongPress}
      android_ripple={{ color: colors.muted }}
    >
      <View style={styles.artWrap}>
        {isActive && isLoading ? (
          <View style={[styles.art, { justifyContent: "center", alignItems: "center" }]}>
            <ActivityIndicator color={colors.primary} size="small" />
          </View>
        ) : (
          <Image source={{ uri: track.thumbnail }} style={styles.art} contentFit="cover" />
        )}
        {isActive && !isLoading && <View style={styles.activeBar} />}
      </View>
      <View style={styles.info}>
        <Text style={styles.title} numberOfLines={1}>{track.name}</Text>
        <Text style={styles.sub} numberOfLines={1}>{track.artist}</Text>
      </View>
      <View style={styles.actions}>
        <Pressable onPress={() => toggleLike(track)} hitSlop={8}>
          <Feather
            name="heart"
            size={16}
            color={liked ? colors.primary : colors.mutedForeground}
          />
        </Pressable>
        {showDownload && (
          isDownloading ? (
            <ActivityIndicator size="small" color={colors.primary} />
          ) : (
            <Pressable onPress={handleDownload} hitSlop={8}>
              <Feather
                name={downloaded ? "check-circle" : "download"}
                size={16}
                color={downloaded ? colors.primary : colors.mutedForeground}
              />
            </Pressable>
          )
        )}
        <Text style={styles.dur}>{formatDuration(track.durationMs)}</Text>
      </View>
    </Pressable>
  );
}
