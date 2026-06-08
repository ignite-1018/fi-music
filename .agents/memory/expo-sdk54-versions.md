---
name: Expo SDK 54 package versions
description: Compatible package versions for Expo SDK 54 in this music app project
---

# Expo SDK 54 Compatible Versions

## Audio streaming
- `@distube/ytdl-core` gets "Sign in to confirm you're not a bot" errors from server-side. **Use `play-dl` instead** — it's in the dependencies and avoids bot detection.
- `play-dl` API: `const { stream, type } = await playdl.stream(url, { quality: 2 })`; type can be 'opus', 'webm', or default → use to set Content-Type

## expo-notifications
- For SDK 54, correct version is `~0.32.17` (not ~0.31.x)
- Works in Expo Go for Android notifications with action buttons
- Use `setNotificationCategoryAsync` for play/pause/next/prev action buttons
- Notification channel must be created before showing notifications on Android

## expo-av
- Deprecated in SDK 54 — will be removed. Replacement: `expo-audio` + `expo-video`
- Still functional for now; warnings are harmless

## OpenAI client
- Must NOT initialize at module load time — crashes server if OPENAI_API_KEY not set
- Use lazy initialization pattern with a module-level singleton getter function

**Why:** These were discovered through runtime failures, not derivable from package.json alone.
