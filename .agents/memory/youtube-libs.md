---
name: YouTube search/playlist libs
description: Which npm packages work for YouTube search, playlist fetch, and audio extraction without API key
---

## ytsr@3.8.4
Logs "type lockupViewModel/gridShelfViewModel is not known" warnings for newer YouTube response types, but still parses and returns video items successfully. Non-fatal. Filter by `item.type === "video"`.

**Why:** YouTube changed their internal response format; ytsr hasn't been updated to match but gracefully skips unknown types.

**How to apply:** Use ytsr for search, ignore the console warnings. Results are still useful (20 tracks typically returned). Consider upgrading to `youtube-sr` if ytsr fully breaks.

## ytpl
Works reliably for fetching public YouTube playlists. Accepts playlist ID or full URL with `?list=` param. Returns `{ title, items[] }` where each item has `id`, `title`, `duration`, `author.name`, `bestThumbnail.url`.

**How to apply:** Extract list ID from URL using `new URL(url).searchParams.get("list")`, then call `ytpl(listId, { limit: 100 })`.

## Audio Streaming — USE yt-dlp (NOT @distube/ytdl-core or play-dl)

As of June 2026, both `@distube/ytdl-core` and `play-dl` are broken due to YouTube's SABR streaming / cipher changes:
- `@distube/ytdl-core`: "Could not parse decipher function. Stream URLs will be missing." → 403 on all CDN URLs
- `play-dl`: throws "Invalid URL" (input: undefined) — same root cause

**Fix:** Install `yt-dlp` as a system Nix dependency, then spawn it as a subprocess to pipe audio:

```typescript
import { spawn } from "child_process";

// In route handler (sync, no async needed):
const ytdlp = spawn("yt-dlp", [
  "--format", "bestaudio[ext=m4a]/bestaudio[ext=webm]/bestaudio/best",
  "--output", "-",       // pipe raw audio to stdout
  "--no-playlist", "--quiet", "--no-warnings",
  "--", videoId,         // pass videoId (not full URL) after --
]);

res.setHeader("Content-Type", "audio/mp4");
res.setHeader("Access-Control-Allow-Origin", "*");
res.setHeader("Cache-Control", "no-cache");
res.status(200);

ytdlp.stdout.pipe(res);
req.on("close", () => ytdlp.kill("SIGTERM"));
ytdlp.on("close", () => res.end());
```

Install: `installSystemDependencies({ packages: ["yt-dlp"] })` in code_execution.

**Why:** yt-dlp is actively maintained and pushes cipher-handling updates within days of YouTube changes. Node.js libs lag months behind.

**esbuild externals for play-dl:** If `play-dl` is ever installed, add `"play-opus"` and `"opusscript"` to the `external` array in `build.mjs` (optional native deps of its `play-audio` dependency that can't be bundled).

## CJS imports in ESM
ytsr and ytpl require `createRequire(import.meta.url)` to use in the ESM API server bundle.
