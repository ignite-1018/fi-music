import { Feather } from "@expo/vector-icons";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import React, { useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  useAccountStatus,
  useAccountPlaylists,
  useAccountRecommendations,
  useAccountPlaylistTracks,
} from "@workspace/api-client-react";
import type { AccountPlaylist, YTTrack } from "@workspace/api-client-react";
import { usePlayer } from "@/contexts/PlayerContext";
import { useColors } from "@/hooks/useColors";
import { TrackItem } from "@/components/TrackItem";

function PrivacyBadge({ privacy }: { privacy: string }) {
  const colors = useColors();
  const isPrivate = privacy === "private";
  const isUnlisted = privacy === "unlisted";
  if (!isPrivate && !isUnlisted) return null;
  return (
    <View style={[styles.privacyBadge, { backgroundColor: isPrivate ? colors.primary + "33" : colors.mutedForeground + "33" }]}>
      <Feather
        name={isPrivate ? "lock" : "eye-off"}
        size={10}
        color={isPrivate ? colors.primary : colors.mutedForeground}
      />
      <Text style={[styles.privacyText, { color: isPrivate ? colors.primary : colors.mutedForeground }]}>
        {isPrivate ? "Private" : "Unlisted"}
      </Text>
    </View>
  );
}

function PlaylistDetail({ playlist, onBack }: { playlist: AccountPlaylist; onBack: () => void }) {
  const colors = useColors();
  const { play } = usePlayer();
  const { data, isLoading } = useAccountPlaylistTracks(
    { playlistId: playlist.id },
    { query: { enabled: true } }
  );
  const tracks = data?.tracks ?? [];

  return (
    <View style={{ flex: 1 }}>
      <View style={[styles.detailHeader, { backgroundColor: colors.card }]}>
        <Pressable onPress={onBack} hitSlop={12} style={styles.backBtn}>
          <Feather name="arrow-left" size={22} color={colors.foreground} />
        </Pressable>
        <View style={styles.detailHeaderInfo}>
          <Text style={[styles.detailTitle, { color: colors.foreground }]} numberOfLines={1}>
            {playlist.title}
          </Text>
          <View style={styles.detailMeta}>
            <PrivacyBadge privacy={playlist.privacy} />
            <Text style={[styles.detailCount, { color: colors.mutedForeground }]}>
              {playlist.itemCount} songs
            </Text>
          </View>
        </View>
        {tracks.length > 0 && (
          <Pressable
            style={[styles.playAllBtn, { backgroundColor: colors.primary }]}
            onPress={() => play(tracks[0]!, tracks.slice(1)).catch(() => null)}
          >
            <Feather name="play" size={14} color="#fff" />
            <Text style={styles.playAllText}>Play</Text>
          </Pressable>
        )}
      </View>

      {isLoading ? (
        <View style={styles.centered}>
          <ActivityIndicator color={colors.primary} size="large" />
        </View>
      ) : tracks.length === 0 ? (
        <View style={styles.centered}>
          <Feather name="music" size={40} color={colors.mutedForeground} />
          <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>
            No tracks in this playlist
          </Text>
        </View>
      ) : (
        <FlatList
          data={tracks}
          keyExtractor={(t, i) => `${t.id}-${i}`}
          contentContainerStyle={{ paddingBottom: 160 }}
          renderItem={({ item, index }) => (
            <TrackItem track={item} queue={tracks.slice(index + 1)} showDownload />
          )}
        />
      )}
    </View>
  );
}

function RecommendationsSection() {
  const colors = useColors();
  const { data, isLoading } = useAccountRecommendations({ query: {} });
  const tracks = data?.tracks ?? [];

  if (isLoading) {
    return (
      <View style={styles.sectionLoader}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  if (tracks.length === 0) {
    return (
      <View style={[styles.emptySection, { backgroundColor: colors.card }]}>
        <Feather name="thumbs-up" size={24} color={colors.mutedForeground} />
        <Text style={[styles.emptySectionText, { color: colors.mutedForeground }]}>
          Like some YouTube videos to see recommendations here
        </Text>
      </View>
    );
  }

  return (
    <>
      {tracks.map((track: YTTrack, i: number) => (
        <TrackItem key={`${track.id}-${i}`} track={track} queue={tracks.slice(i + 1)} showDownload />
      ))}
    </>
  );
}

function PlaylistCard({ playlist, onPress }: { playlist: AccountPlaylist; onPress: () => void }) {
  const colors = useColors();
  return (
    <TouchableOpacity
      style={[styles.playlistCard, { backgroundColor: colors.card }]}
      onPress={onPress}
      activeOpacity={0.75}
    >
      <Image
        source={{ uri: playlist.thumbnail || "https://i.ytimg.com/vi/default/mqdefault.jpg" }}
        style={styles.playlistThumb}
        contentFit="cover"
      />
      <View style={styles.playlistInfo}>
        <Text style={[styles.playlistTitle, { color: colors.foreground }]} numberOfLines={2}>
          {playlist.title}
        </Text>
        <View style={styles.playlistMeta}>
          <PrivacyBadge privacy={playlist.privacy} />
          <Text style={[styles.playlistCount, { color: colors.mutedForeground }]}>
            {playlist.itemCount} songs
          </Text>
        </View>
      </View>
      <Feather name="chevron-right" size={18} color={colors.mutedForeground} />
    </TouchableOpacity>
  );
}

function ConnectedView() {
  const colors = useColors();
  const { data: statusData } = useAccountStatus({ query: {} });
  const { data: playlistsData, isLoading: playlistsLoading } = useAccountPlaylists({ query: {} });
  const [selectedPlaylist, setSelectedPlaylist] = useState<AccountPlaylist | null>(null);
  const [activeSection, setActiveSection] = useState<"playlists" | "liked">("playlists");

  const profile = statusData?.profile;
  const playlists = playlistsData?.playlists ?? [];

  if (selectedPlaylist) {
    return (
      <PlaylistDetail
        playlist={selectedPlaylist}
        onBack={() => setSelectedPlaylist(null)}
      />
    );
  }

  return (
    <ScrollView
      style={{ flex: 1 }}
      contentContainerStyle={{ paddingBottom: 160 }}
      showsVerticalScrollIndicator={false}
    >
      {profile && (
        <View style={[styles.profileCard, { backgroundColor: colors.card }]}>
          <Image
            source={{ uri: profile.picture }}
            style={styles.profileAvatar}
            contentFit="cover"
          />
          <View style={styles.profileInfo}>
            <Text style={[styles.profileName, { color: colors.foreground }]}>{profile.name}</Text>
            <Text style={[styles.profileEmail, { color: colors.mutedForeground }]}>{profile.email}</Text>
          </View>
          <View style={[styles.connectedBadge, { backgroundColor: colors.primary + "22" }]}>
            <Feather name="check-circle" size={12} color={colors.primary} />
            <Text style={[styles.connectedText, { color: colors.primary }]}>Connected</Text>
          </View>
        </View>
      )}

      <View style={styles.sectionToggle}>
        {(["playlists", "liked"] as const).map((s) => (
          <Pressable
            key={s}
            style={[
              styles.toggleBtn,
              { backgroundColor: activeSection === s ? colors.primary : colors.card },
            ]}
            onPress={() => setActiveSection(s)}
          >
            <Feather
              name={s === "playlists" ? "list" : "thumbs-up"}
              size={14}
              color={activeSection === s ? "#fff" : colors.mutedForeground}
            />
            <Text style={[styles.toggleText, { color: activeSection === s ? "#fff" : colors.mutedForeground }]}>
              {s === "playlists" ? "Your Playlists" : "Liked Videos"}
            </Text>
          </Pressable>
        ))}
      </View>

      {activeSection === "playlists" ? (
        <View style={styles.section}>
          {playlistsLoading ? (
            <View style={styles.sectionLoader}>
              <ActivityIndicator color={colors.primary} />
            </View>
          ) : playlists.length === 0 ? (
            <View style={[styles.emptySection, { backgroundColor: colors.card }]}>
              <Feather name="list" size={24} color={colors.mutedForeground} />
              <Text style={[styles.emptySectionText, { color: colors.mutedForeground }]}>
                No playlists found
              </Text>
            </View>
          ) : (
            playlists.map((pl) => (
              <PlaylistCard
                key={pl.id}
                playlist={pl}
                onPress={() => setSelectedPlaylist(pl)}
              />
            ))
          )}
        </View>
      ) : (
        <View style={styles.section}>
          <RecommendationsSection />
        </View>
      )}
    </ScrollView>
  );
}

function DisconnectedView() {
  const colors = useColors();

  return (
    <View style={styles.disconnectedContainer}>
      <View style={[styles.connectCard, { backgroundColor: colors.card }]}>
        <View style={[styles.googleIcon, { backgroundColor: "#fff" }]}>
          <Text style={styles.googleG}>G</Text>
        </View>
        <Text style={[styles.connectTitle, { color: colors.foreground }]}>
          Connect your Google Account
        </Text>
        <Text style={[styles.connectSubtitle, { color: colors.mutedForeground }]}>
          Access your private YouTube playlists and liked videos directly inside the app.
        </Text>
        <View style={styles.featureList}>
          {[
            { icon: "lock", label: "Private & unlisted playlists" },
            { icon: "thumbs-up", label: "Your liked videos" },
            { icon: "list", label: "All your YouTube playlists" },
          ].map((f) => (
            <View key={f.label} style={styles.featureRow}>
              <Feather name={f.icon as any} size={16} color={colors.primary} />
              <Text style={[styles.featureText, { color: colors.foreground }]}>{f.label}</Text>
            </View>
          ))}
        </View>
        <View style={[styles.pendingBadge, { backgroundColor: colors.primary + "18", borderColor: colors.primary + "44", borderWidth: 1 }]}>
          <Feather name="clock" size={14} color={colors.primary} />
          <Text style={[styles.pendingText, { color: colors.primary }]}>
            Waiting for Google account authorization…
          </Text>
        </View>
        <Text style={[styles.connectHint, { color: colors.mutedForeground }]}>
          Use the Google account connection panel that appeared in the sidebar to authorize access.
        </Text>
      </View>
    </View>
  );
}

export default function AccountScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const topPad = Platform.OS === "web" ? 67 : insets.top;

  const { data: statusData, isLoading } = useAccountStatus({ query: {} });
  const connected = statusData?.connected ?? false;

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { paddingTop: topPad + 12 }]}>
        <Text style={[styles.title, { color: colors.foreground }]}>Account</Text>
        {!isLoading && (
          <View style={[styles.statusDot, { backgroundColor: connected ? "#1DB954" : colors.mutedForeground }]} />
        )}
      </View>

      {isLoading ? (
        <View style={styles.centered}>
          <ActivityIndicator color={colors.primary} size="large" />
        </View>
      ) : connected ? (
        <ConnectedView />
      ) : (
        <DisconnectedView />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    paddingHorizontal: 16,
    paddingBottom: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  title: {
    fontSize: 28,
    fontFamily: "Inter_700Bold",
    letterSpacing: -0.5,
    flex: 1,
  },
  statusDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  centered: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },

  disconnectedContainer: {
    flex: 1,
    justifyContent: "center",
    paddingHorizontal: 20,
    paddingBottom: 80,
  },
  connectCard: {
    borderRadius: 20,
    padding: 28,
    alignItems: "center",
    gap: 14,
  },
  googleIcon: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: "center",
    justifyContent: "center",
    elevation: 4,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 6,
  },
  googleG: {
    fontSize: 26,
    fontFamily: "Inter_700Bold",
    color: "#4285F4",
  },
  connectTitle: {
    fontSize: 20,
    fontFamily: "Inter_700Bold",
    textAlign: "center",
    letterSpacing: -0.3,
  },
  connectSubtitle: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    textAlign: "center",
    lineHeight: 20,
    marginTop: -4,
  },
  featureList: {
    width: "100%",
    gap: 10,
    marginTop: 4,
  },
  featureRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  featureText: {
    fontSize: 14,
    fontFamily: "Inter_500Medium",
  },
  pendingBadge: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 14,
    gap: 8,
    width: "100%",
    marginTop: 4,
  },
  pendingText: {
    fontSize: 13,
    fontFamily: "Inter_500Medium",
    flex: 1,
  },
  connectHint: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    textAlign: "center",
    lineHeight: 18,
    marginTop: -4,
  },

  profileCard: {
    marginHorizontal: 16,
    marginBottom: 16,
    borderRadius: 16,
    padding: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  profileAvatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: "#282828",
  },
  profileInfo: { flex: 1 },
  profileName: {
    fontSize: 16,
    fontFamily: "Inter_600SemiBold",
    marginBottom: 2,
  },
  profileEmail: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
  },
  connectedBadge: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 5,
    gap: 4,
  },
  connectedText: {
    fontSize: 11,
    fontFamily: "Inter_600SemiBold",
  },

  sectionToggle: {
    flexDirection: "row",
    marginHorizontal: 16,
    marginBottom: 16,
    gap: 8,
  },
  toggleBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 10,
    borderRadius: 12,
    gap: 6,
  },
  toggleText: {
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
  },

  section: {
    paddingHorizontal: 0,
    gap: 0,
  },

  playlistCard: {
    flexDirection: "row",
    alignItems: "center",
    marginHorizontal: 16,
    marginBottom: 10,
    borderRadius: 12,
    padding: 12,
    gap: 12,
  },
  playlistThumb: {
    width: 56,
    height: 56,
    borderRadius: 8,
    backgroundColor: "#282828",
  },
  playlistInfo: { flex: 1 },
  playlistTitle: {
    fontSize: 14,
    fontFamily: "Inter_600SemiBold",
    marginBottom: 4,
    lineHeight: 18,
  },
  playlistMeta: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  playlistCount: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
  },
  privacyBadge: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 4,
    paddingHorizontal: 5,
    paddingVertical: 2,
    gap: 3,
  },
  privacyText: {
    fontSize: 10,
    fontFamily: "Inter_600SemiBold",
  },

  detailHeader: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 12,
  },
  backBtn: { padding: 4 },
  detailHeaderInfo: { flex: 1 },
  detailTitle: {
    fontSize: 16,
    fontFamily: "Inter_700Bold",
    marginBottom: 4,
  },
  detailMeta: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  detailCount: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
  },
  playAllBtn: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    gap: 6,
  },
  playAllText: {
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
    color: "#fff",
  },

  sectionLoader: {
    paddingVertical: 24,
    alignItems: "center",
  },
  emptySection: {
    marginHorizontal: 16,
    borderRadius: 12,
    padding: 24,
    alignItems: "center",
    gap: 10,
  },
  emptySectionText: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    textAlign: "center",
  },
  emptyText: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    marginTop: 12,
  },
});
