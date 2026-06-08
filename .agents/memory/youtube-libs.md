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

## @distube/ytdl-core
Maintained fork of ytdl-core. Use `ytdl.chooseFormat(info.formats, { quality: "highestaudio", filter: "audioonly" })` to get audio-only stream URL. Accepts video URL or ID.

## CJS imports in ESM
All three packages require `createRequire(import.meta.url)` to use in the ESM API server bundle.
