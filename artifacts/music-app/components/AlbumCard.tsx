import { Image } from "expo-image";
import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import type { SpotifyAlbum } from "@workspace/api-client-react";
import { useColors } from "@/hooks/useColors";

interface AlbumCardProps {
  album: SpotifyAlbum;
  onPress?: () => void;
  size?: number;
}

export function AlbumCard({ album, onPress, size = 140 }: AlbumCardProps) {
  const colors = useColors();
  const artUrl = album.images[0]?.url;
  const artistName = album.artists.map((a) => a.name).join(", ");

  const styles = StyleSheet.create({
    container: {
      width: size,
    },
    art: {
      width: size,
      height: size,
      borderRadius: 8,
      backgroundColor: colors.muted,
      marginBottom: 8,
    },
    name: {
      fontSize: 13,
      fontFamily: "Inter_500Medium",
      color: colors.foreground,
      numberOfLines: 1,
    },
    artist: {
      fontSize: 12,
      fontFamily: "Inter_400Regular",
      color: colors.mutedForeground,
      marginTop: 2,
    },
  });

  return (
    <Pressable
      style={({ pressed }) => [styles.container, { opacity: pressed ? 0.7 : 1 }]}
      onPress={onPress}
    >
      <Image source={{ uri: artUrl }} style={styles.art} contentFit="cover" />
      <Text style={styles.name} numberOfLines={1}>{album.name}</Text>
      <Text style={styles.artist} numberOfLines={1}>{artistName}</Text>
    </Pressable>
  );
}
