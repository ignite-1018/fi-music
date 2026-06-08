---
name: Spotify API deprecations
description: Deprecated Spotify API endpoints and working alternatives
---

## Deprecated endpoints (as of Nov 2024)
- `/v1/browse/new-releases` — deprecated; returns "Active preview..." plain text (not JSON)
- `/v1/browse/featured-playlists` — same issue
- Curated playlist tracks (e.g. 37i9dQZEVXbMDoHDwVN2tF) may require Premium scope

## Working alternatives with client_credentials
- New albums: `search?q=tag:new&type=album&limit=12&market=US`
- Featured tracks: `search?q=pop+hits&type=track&limit=20&market=US`
- Year filter: `search?q=year:2025&type=track&limit=20&market=US`

**Why:** Spotify restricted many browse/editorial endpoints to partners only.
