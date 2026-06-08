import * as Notifications from "expo-notifications";
import { useEffect, useRef } from "react";
import { Platform } from "react-native";
import { usePlayer } from "@/contexts/PlayerContext";

const CHANNEL_ID = "fi_music_playback";
const NOTIF_ID = "fi_now_playing";
const CAT_ID = "fi_playback";

const ACTION_PREV = "prev";
const ACTION_PLAY_PAUSE = "play_pause";
const ACTION_NEXT = "next";

async function ensureChannel() {
  if (Platform.OS !== "android") return;
  await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
    name: "Music Playback",
    importance: Notifications.AndroidImportance.LOW,
    sound: null,
    vibrationPattern: null,
    showBadge: false,
  });
}

export function useMediaNotification() {
  const { currentTrack, isPlaying, pause, resume, next, prev } = usePlayer();
  const permGranted = useRef(false);

  useEffect(() => {
    if (Platform.OS !== "android") return;
    async function setup() {
      const { status } = await Notifications.requestPermissionsAsync();
      permGranted.current = status === "granted";
      if (permGranted.current) await ensureChannel();
    }
    setup().catch(() => null);
  }, []);

  useEffect(() => {
    if (Platform.OS !== "android") return;
    const sub = Notifications.addNotificationResponseReceivedListener(
      (response) => {
        const id = response.actionIdentifier;
        if (id === ACTION_PREV) prev().catch(() => null);
        else if (id === ACTION_PLAY_PAUSE) {
          if (isPlaying) pause().catch(() => null);
          else resume().catch(() => null);
        } else if (id === ACTION_NEXT) next().catch(() => null);
      }
    );
    return () => sub.remove();
  }, [isPlaying, pause, resume, next, prev]);

  useEffect(() => {
    if (Platform.OS !== "android") return;

    if (!currentTrack) {
      Notifications.dismissNotificationAsync(NOTIF_ID).catch(() => null);
      return;
    }

    async function update() {
      if (!permGranted.current) return;

      await Notifications.setNotificationCategoryAsync(CAT_ID, [
        {
          identifier: ACTION_PREV,
          buttonTitle: "⏮ Prev",
          options: { opensAppToForeground: false },
        },
        {
          identifier: ACTION_PLAY_PAUSE,
          buttonTitle: isPlaying ? "⏸ Pause" : "▶ Play",
          options: { opensAppToForeground: false },
        },
        {
          identifier: ACTION_NEXT,
          buttonTitle: "⏭ Next",
          options: { opensAppToForeground: false },
        },
      ]);

      await Notifications.scheduleNotificationAsync({
        identifier: NOTIF_ID,
        content: {
          title: currentTrack!.name,
          body: currentTrack!.artist,
          sticky: true,
          categoryIdentifier: CAT_ID,
          data: { trackId: currentTrack!.id },
          autoDismiss: false,
        },
        trigger: null,
      });
    }

    update().catch(() => null);
  }, [currentTrack?.id, isPlaying]);
}
