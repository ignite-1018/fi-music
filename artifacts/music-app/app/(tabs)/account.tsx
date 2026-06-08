import { Feather } from "@expo/vector-icons";
import { Image } from "expo-image";
import React, { useCallback, useEffect, useState } from "react";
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
import type { YTTrack } from "@workspace/api-client-react";
import { useGoogleAuth } from "@/contexts/GoogleAuthContext";
import { usePlayer } from "@/contexts/PlayerContext";
import { useColors } from "@/hooks/useColors";
import { TrackItem } from "@/components/TrackItem";

// ─── YouTube API types ─────────────────────────────────────────────────────────
interface YTPlaylistItem {
  id: string;
  snippet: {
    title: string;
    description?: string;
    thumbnails?: { medium?: { url: string }; default?: { url: string } };
    resourceId?: { videoId?: string };
    videoOwnerChannelTitle?: string;
  };
  contentDetails?: { itemCount?: number };
  status?: { privacyStatus?: string };
}
interface YTPlaylistList {
  items?: YTPlaylistItem[];
}
interface YTPlaylistItems {
  items?: YTPlaylistItem[];
}

interface UserPlaylist {
  id: string;
  title: string;
  thumbnail: string;
  itemCount: number;
  privacy: string;
}

const CLIENT_ID = process.env["EXPO_PUBLIC_GOOGLE_CLIENT_ID"] ?? "";

// ─── Setup required screen ─────────────────────────────────────────────────────
function SetupRequired() {
  const colors = useColors();
  return (
    <View style={styles.centered}>
      <View style={[styles.setupCard, { backgroundColor: colors.card }]}>
        <Feather name="alert-circle" size={36} color={colors.primary} />
        <Text style={[styles.setupTitle, { color: colors.foreground }]}>
          Google Client ID Required
        </Text>
        <Text style={[styles.setupDesc, { color: colors.mutedForeground }]}>
          To enable Google sign-in, add{" "}
          <Text style={{ color: colors.primary, fontFamily: "Inter_600SemiBold" }}>
            EXPO_PUBLIC_GOOGLE_CLIENT_ID
          </Text>{" "}
          as an environment variable.
        </Text>
        <View style={[styles.setupSteps, { backgroundColor: colors.background }]}>
          {[
            "Go to console.cloud.google.com",
            "Enable YouTube Data API v3",
            'Create OAuth 2.0 Web Client ID',
            "Add EXPO_PUBLIC_GOOGLE_CLIENT_ID secret",
          ].map((step, i) => (
            <View key={i} style={styles.setupStep}>
              <View style={[styles.stepNum, { backgroundColor: colors.primary }]}>
                <Text style={styles.stepNumText}>{i + 1}</Text>
              </View>
              <Text style={[styles.stepText, { color: colors.foreground }]}>{step}</Text>
            </View>
          ))}
        </View>
      </View>
    </View>
  );
}

// ─── Sign-in screen ────────────────────────────────────────────────────────────
function SignInView() {
  const colors = useColors();
  const { signIn, isSigningIn } = useGoogleAuth();

  return (
    <View style={styles.centered}>
      <View style={[styles.signInCard, { backgroundColor: colors.card }]}>
        <View style={styles.googleLogo}>
          <Text style={styles.googleG}>G</Text>
        </View>

        <Text style={[styles.signInTitle, { color: colors.foreground }]}>
          Connect your Google Account
        </Text>
        <Text style={[styles.signInSubtitle, { color: colors.mutedForeground }]}>
          Access your YouTube playlists (including private ones) and liked videos right inside the app.
        </Text>

        <View style={styles.featureList}>
          {[
            { icon: "lock" as const, label: "Private & unlisted playlists" },
            { icon: "thumbs-up" as const, label: "Your liked videos" },
            { icon: "list" as const, label: "All your YouTube playlists" },
          ].map((f) => (
            <View key={f.label} style={styles.featureRow}>
              <Feather name={f.icon} size={15} color={colors.primary} />
              <Text style={[styles.featureText, { color: colors.foreground }]}>{f.label}</Text>
            </View>
          ))}
        </View>

        <TouchableOpacity
          style={[styles.googleBtn, { opacity: isSigningIn ? 0.7 : 1 }]}
          onPress={() => signIn().catch(() => null)}
          disabled={isSigningIn}
          activeOpacity={0.8}
        >
          {isSigningIn ? (
            <ActivityIndicator color="#1a1a1a" size="small" />
          ) : (
            <Text style={styles.googleBtnText}>Sign in with Google</Text>
          )}
        </TouchableOpacity>

        <Text style={[styles.privacyNote, { color: colors.mutedForeground }]}>
          Only YouTube data is accessed. Your account is never modified.
        </Text>
      </View>
    </View>
  );
}

// ─── Privacy badge ─────────────────────────────────────────────────────────────
function PrivacyBadge({ privacy }: { privacy: string }) {
  const colors = useColors();
  if (privacy === "public") return null;
  const isPrivate = privacy === "private";
  return (
    <View style={[styles.privacyBadge, { backgroundColor: isPrivate ? colors.primary + "30" : colors.mutedForeground + "30" }]}>
      <Feather name={isPrivate ? "lock" : "eye-off"} size={9} color={isPrivate ? colors.primary : colors.mutedForeground} />
      <Text style={[styles.privacyText, { color: isPrivate ? colors.primary : colors.mutedForeground }]}>
        {isPrivate ? "Private" : "Unlisted"}
      </Text>
    </View>
  );
}

// ─── Playlist detail ───────────────────────────────────────────────────────────
function PlaylistDetail({ playlist, onBack }: { playlist: UserPlaylist; onBack: () => void }) {
  const colors = useColors();
  const { ytFetch } = useGoogleAuth();
  const { play } = usePlayer();
  const [tracks, setTracks] = useState<YTTrack[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    ytFetch<YTPlaylistItems>(
      `/playlistItems?part=snippet,contentDetails&playlistId=${encodeURIComponent(playlist.id)}&maxResults=50`
    )
      .then((data) => {
        const mapped = (data.items ?? [])
          .filter((item) => item.snippet.resourceId?.videoId)
          .map((item) => {
            const vid = item.snippet.resourceId!.videoId!;
            return {
              id: vid,
              name: item.snippet.title,
              artist: item.snippet.videoOwnerChannelTitle ?? "Unknown",
              thumbnail:
                item.snippet.thumbnails?.medium?.url ??
                item.snippet.thumbnails?.default?.url ??
                `https://i.ytimg.com/vi/${vid}/mqdefault.jpg`,
              durationMs: 0,
            };
          });
        setTracks(mapped);
      })
      .catch(() => null)
      .finally(() => setLoading(false));
  }, [playlist.id, ytFetch]);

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
            <Feather name="play" size={13} color="#fff" />
            <Text style={styles.playAllText}>Play All</Text>
          </Pressable>
        )}
      </View>

      {loading ? (
        <View style={styles.centered}>
          <ActivityIndicator color={colors.primary} size="large" />
        </View>
      ) : tracks.length === 0 ? (
        <View style={styles.centered}>
          <Feather name="music" size={40} color={colors.mutedForeground} />
          <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>
            No tracks found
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

// ─── Connected view ────────────────────────────────────────────────────────────
function ConnectedView() {
  const colors = useColors();
  const { user, signOut, ytFetch } = useGoogleAuth();
  const { play } = usePlayer();

  const [playlists, setPlaylists] = useState<UserPlaylist[]>([]);
  const [likedTracks, setLikedTracks] = useState<YTTrack[]>([]);
  const [loadingPlaylists, setLoadingPlaylists] = useState(true);
  const [loadingLiked, setLoadingLiked] = useState(true);
  const [tab, setTab] = useState<"playlists" | "liked">("playlists");
  const [selectedPlaylist, setSelectedPlaylist] = useState<UserPlaylist | null>(null);

  useEffect(() => {
    ytFetch<YTPlaylistList>(
      `/playlists?part=snippet,contentDetails,status&mine=true&maxResults=50`
    )
      .then((data) => {
        setPlaylists(
          (data.items ?? []).map((item) => ({
            id: item.id,
            title: item.snippet.title,
            thumbnail:
              item.snippet.thumbnails?.medium?.url ??
              item.snippet.thumbnails?.default?.url ??
              "",
            itemCount: item.contentDetails?.itemCount ?? 0,
            privacy: item.status?.privacyStatus ?? "public",
          }))
        );
      })
      .catch(() => null)
      .finally(() => setLoadingPlaylists(false));
  }, [ytFetch]);

  useEffect(() => {
    ytFetch<YTPlaylistItems>(
      `/playlistItems?part=snippet,contentDetails&playlistId=LL&maxResults=40`
    )
      .then((data) => {
        setLikedTracks(
          (data.items ?? [])
            .filter((item) => item.snippet.resourceId?.videoId)
            .map((item) => {
              const vid = item.snippet.resourceId!.videoId!;
              return {
                id: vid,
                name: item.snippet.title,
                artist: item.snippet.videoOwnerChannelTitle ?? "Unknown",
                thumbnail:
                  item.snippet.thumbnails?.medium?.url ??
                  item.snippet.thumbnails?.default?.url ??
                  `https://i.ytimg.com/vi/${vid}/mqdefault.jpg`,
                durationMs: 0,
              };
            })
        );
      })
      .catch(() => null)
      .finally(() => setLoadingLiked(false));
  }, [ytFetch]);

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
      {/* Profile card */}
      {user && (
        <View style={[styles.profileCard, { backgroundColor: colors.card }]}>
          <Image source={{ uri: user.picture }} style={styles.avatar} contentFit="cover" />
          <View style={styles.profileInfo}>
            <Text style={[styles.profileName, { color: colors.foreground }]}>{user.name}</Text>
            <Text style={[styles.profileEmail, { color: colors.mutedForeground }]}>{user.email}</Text>
          </View>
          <Pressable onPress={() => signOut().catch(() => null)} hitSlop={8}>
            <Feather name="log-out" size={18} color={colors.mutedForeground} />
          </Pressable>
        </View>
      )}

      {/* Tab switcher */}
      <View style={styles.tabRow}>
        {(["playlists", "liked"] as const).map((t) => (
          <Pressable
            key={t}
            style={[
              styles.tabBtn,
              { backgroundColor: tab === t ? colors.primary : colors.card },
            ]}
            onPress={() => setTab(t)}
          >
            <Feather
              name={t === "playlists" ? "list" : "thumbs-up"}
              size={13}
              color={tab === t ? "#fff" : colors.mutedForeground}
            />
            <Text style={[styles.tabText, { color: tab === t ? "#fff" : colors.mutedForeground }]}>
              {t === "playlists" ? "Your Playlists" : "Liked Videos"}
            </Text>
          </Pressable>
        ))}
      </View>

      {/* Playlists tab */}
      {tab === "playlists" && (
        loadingPlaylists ? (
          <View style={[styles.centered, { paddingTop: 40 }]}>
            <ActivityIndicator color={colors.primary} />
          </View>
        ) : playlists.length === 0 ? (
          <View style={[styles.emptySection, { backgroundColor: colors.card }]}>
            <Feather name="list" size={28} color={colors.mutedForeground} />
            <Text style={[styles.emptySectionText, { color: colors.mutedForeground }]}>
              No playlists found
            </Text>
          </View>
        ) : (
          playlists.map((pl) => (
            <TouchableOpacity
              key={pl.id}
              style={[styles.playlistRow, { backgroundColor: colors.card }]}
              onPress={() => setSelectedPlaylist(pl)}
              activeOpacity={0.75}
            >
              <Image
                source={{ uri: pl.thumbnail }}
                style={styles.plThumb}
                contentFit="cover"
              />
              <View style={styles.plInfo}>
                <Text style={[styles.plTitle, { color: colors.foreground }]} numberOfLines={2}>
                  {pl.title}
                </Text>
                <View style={styles.plMeta}>
                  <PrivacyBadge privacy={pl.privacy} />
                  <Text style={[styles.plCount, { color: colors.mutedForeground }]}>
                    {pl.itemCount} songs
                  </Text>
                </View>
              </View>
              <Feather name="chevron-right" size={17} color={colors.mutedForeground} />
            </TouchableOpacity>
          ))
        )
      )}

      {/* Liked videos tab */}
      {tab === "liked" && (
        loadingLiked ? (
          <View style={[styles.centered, { paddingTop: 40 }]}>
            <ActivityIndicator color={colors.primary} />
          </View>
        ) : likedTracks.length === 0 ? (
          <View style={[styles.emptySection, { backgroundColor: colors.card }]}>
            <Feather name="thumbs-up" size={28} color={colors.mutedForeground} />
            <Text style={[styles.emptySectionText, { color: colors.mutedForeground }]}>
              No liked videos found
            </Text>
          </View>
        ) : (
          <>
            {likedTracks.length > 0 && (
              <Pressable
                style={[styles.playAllRow, { backgroundColor: colors.primary }]}
                onPress={() => play(likedTracks[0]!, likedTracks.slice(1)).catch(() => null)}
              >
                <Feather name="play" size={14} color="#fff" />
                <Text style={styles.playAllRowText}>Play All Liked</Text>
              </Pressable>
            )}
            {likedTracks.map((track, i) => (
              <TrackItem
                key={`${track.id}-${i}`}
                track={track}
                queue={likedTracks.slice(i + 1)}
                showDownload
              />
            ))}
          </>
        )
      )}
    </ScrollView>
  );
}

// ─── Main screen ───────────────────────────────────────────────────────────────
export default function AccountScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const { user, isLoading } = useGoogleAuth();
  const hasClientId = Boolean(CLIENT_ID);

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { paddingTop: topPad + 12 }]}>
        <Text style={[styles.headerTitle, { color: colors.foreground }]}>Account</Text>
        {user && (
          <View style={[styles.connectedPill, { backgroundColor: "#1DB95422" }]}>
            <View style={[styles.connectedDot, { backgroundColor: "#1DB954" }]} />
            <Text style={[styles.connectedLabel, { color: "#1DB954" }]}>Connected</Text>
          </View>
        )}
      </View>

      {isLoading ? (
        <View style={styles.centered}>
          <ActivityIndicator color={colors.primary} size="large" />
        </View>
      ) : !hasClientId ? (
        <SetupRequired />
      ) : user ? (
        <ConnectedView />
      ) : (
        <SignInView />
      )}
    </View>
  );
}

// ─── Styles ────────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  container: { flex: 1 },
  centered: { flex: 1, alignItems: "center", justifyContent: "center", padding: 20 },
  header: {
    paddingHorizontal: 16,
    paddingBottom: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  headerTitle: {
    fontSize: 28,
    fontFamily: "Inter_700Bold",
    letterSpacing: -0.5,
    flex: 1,
  },
  connectedPill: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 5,
    gap: 5,
  },
  connectedDot: { width: 7, height: 7, borderRadius: 3.5 },
  connectedLabel: { fontSize: 11, fontFamily: "Inter_600SemiBold" },

  // Setup required
  setupCard: {
    borderRadius: 20,
    padding: 24,
    alignItems: "center",
    gap: 14,
    maxWidth: 360,
    width: "100%",
  },
  setupTitle: { fontSize: 18, fontFamily: "Inter_700Bold", textAlign: "center" },
  setupDesc: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    textAlign: "center",
    lineHeight: 20,
  },
  setupSteps: { width: "100%", borderRadius: 12, padding: 14, gap: 10 },
  setupStep: { flexDirection: "row", alignItems: "center", gap: 10 },
  stepNum: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
  },
  stepNumText: { fontSize: 11, fontFamily: "Inter_700Bold", color: "#fff" },
  stepText: { fontSize: 13, fontFamily: "Inter_400Regular", flex: 1 },

  // Sign-in
  signInCard: {
    borderRadius: 24,
    padding: 28,
    alignItems: "center",
    gap: 16,
    maxWidth: 360,
    width: "100%",
  },
  googleLogo: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: "#fff",
    alignItems: "center",
    justifyContent: "center",
    elevation: 4,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 6,
  },
  googleG: { fontSize: 28, fontFamily: "Inter_700Bold", color: "#4285F4" },
  signInTitle: { fontSize: 20, fontFamily: "Inter_700Bold", textAlign: "center", letterSpacing: -0.3 },
  signInSubtitle: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    textAlign: "center",
    lineHeight: 19,
    marginTop: -6,
  },
  featureList: { width: "100%", gap: 10 },
  featureRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  featureText: { fontSize: 14, fontFamily: "Inter_500Medium" },
  googleBtn: {
    backgroundColor: "#fff",
    borderRadius: 14,
    paddingVertical: 14,
    paddingHorizontal: 24,
    width: "100%",
    alignItems: "center",
    marginTop: 4,
    elevation: 3,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 6,
  },
  googleBtnText: { fontSize: 15, fontFamily: "Inter_600SemiBold", color: "#1a1a1a" },
  privacyNote: { fontSize: 11, fontFamily: "Inter_400Regular", textAlign: "center", lineHeight: 16 },

  // Profile
  profileCard: {
    marginHorizontal: 16,
    marginBottom: 16,
    borderRadius: 16,
    padding: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  avatar: { width: 48, height: 48, borderRadius: 24, backgroundColor: "#282828" },
  profileInfo: { flex: 1 },
  profileName: { fontSize: 15, fontFamily: "Inter_600SemiBold", marginBottom: 2 },
  profileEmail: { fontSize: 12, fontFamily: "Inter_400Regular" },

  // Tabs
  tabRow: { flexDirection: "row", marginHorizontal: 16, marginBottom: 14, gap: 8 },
  tabBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 10,
    borderRadius: 12,
    gap: 6,
  },
  tabText: { fontSize: 13, fontFamily: "Inter_600SemiBold" },

  // Playlist list
  playlistRow: {
    flexDirection: "row",
    alignItems: "center",
    marginHorizontal: 16,
    marginBottom: 10,
    borderRadius: 12,
    padding: 12,
    gap: 12,
  },
  plThumb: { width: 56, height: 56, borderRadius: 8, backgroundColor: "#282828" },
  plInfo: { flex: 1 },
  plTitle: { fontSize: 14, fontFamily: "Inter_600SemiBold", marginBottom: 4, lineHeight: 18 },
  plMeta: { flexDirection: "row", alignItems: "center", gap: 6 },
  plCount: { fontSize: 12, fontFamily: "Inter_400Regular" },

  // Privacy badge
  privacyBadge: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 4,
    paddingHorizontal: 5,
    paddingVertical: 2,
    gap: 3,
  },
  privacyText: { fontSize: 10, fontFamily: "Inter_600SemiBold" },

  // Playlist detail header
  detailHeader: {
    flexDirection: "row",
    alignItems: "center",
    padding: 16,
    gap: 12,
  },
  backBtn: { padding: 4 },
  detailHeaderInfo: { flex: 1 },
  detailTitle: { fontSize: 16, fontFamily: "Inter_700Bold", marginBottom: 3 },
  detailMeta: { flexDirection: "row", alignItems: "center", gap: 6 },
  detailCount: { fontSize: 12, fontFamily: "Inter_400Regular" },
  playAllBtn: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 18,
    gap: 5,
  },
  playAllText: { fontSize: 12, fontFamily: "Inter_600SemiBold", color: "#fff" },

  // Liked play all
  playAllRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    marginHorizontal: 16,
    marginBottom: 12,
    borderRadius: 12,
    paddingVertical: 12,
    gap: 8,
  },
  playAllRowText: { fontSize: 14, fontFamily: "Inter_600SemiBold", color: "#fff" },

  // Empty states
  emptySection: {
    marginHorizontal: 16,
    borderRadius: 12,
    padding: 28,
    alignItems: "center",
    gap: 10,
  },
  emptySectionText: { fontSize: 14, fontFamily: "Inter_400Regular", textAlign: "center" },
  emptyText: { fontSize: 14, fontFamily: "Inter_400Regular", marginTop: 12 },
});
