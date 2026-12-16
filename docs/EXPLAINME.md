# EXPLAINME — Simple Guide to the Swami Darbar App

## What This App Does
This is the official spiritual web app (PWA) for **Shree Swami Samarth Seva Darbar, Jaysingpur** (`श्री स्वामी समर्थ सेवा दरबार, जयसिंगपूर`). Devotees can install it on their phone or open it in a browser in **Marathi or English**, and its core bundled pages, texts, and cached 2026 calendar data can keep working **without internet** after initial load/caching (live YouTube videos, temple photo gallery updates, and remote fonts still need an active network unless already cached).

### The 5 Main Screens (Bottom Navigation)
1. **Calendar (`दिनदर्शिका`):** Shows monthly Marathi Panchang (Tithi, Paksha, Nakshatra, Sunrise/Sunset, Rahu Kaal), special highlights for the **9-day Datta Jayanti Saptah (Dec 16–24, 2026)**, and lets users save private daily notes on any date.
2. **Festivals (`सण`):** Lists all major festivals, Ekadashi, Sankashti Chaturthi, Pournima, Amavasya, and Swami special days from 2025 to 2030, plus the 9-day Datta Jayanti schedule.
3. **Saramrut (`सारामृत`):** Contains the complete **21 Adhyays of Shree Swami Charitra Saramrut** offline, with 3-day / 7-day / 21-day Parayan progress tracking, bookmarks, last-read auto-resume, text search, and day/night/parchment reading themes.
4. **Daily Seva (`नित्यसेवा`):** Includes an interactive **108 Japa Mala counter** (with vocal chant & temple bell sound), **Tarak Mantra** player, **19 offline Stotras & Mantras** (Stotra Sangrah), **Swaamirajmaaulii bhajan videos**, Aarti Sangrah, Agnihotra Vidhi, and Ganpati Atharvashirsha.
5. **Darbar & Muhurat (`केंद्र`):** Shows Jaysingpur Darbar address, daily Aarti timings, phone contacts, Google Maps/Instagram/Google Meet links, a live **Temple Photo Gallery**, Shubh Muhurats, and the 18 Seva Marg departments.

## How It Is Built Under the Hood
- **No Cloud Database:** There is no Firebase, Supabase, or remote user database. Personal records (daily notes, Japa count, Parayan progress, and saved MP3/MP4 files) are stored **only on the user's device browser** via `localStorage` and `IndexedDB` — so clearing browser/PWA storage, using private mode, or switching devices can remove saved data, and storage failure banners alert the user if the browser blocks writes.
- **Locked Mobile Screen Layout:** The top header and bottom navigation bar stay pinned to the top and bottom of the screen while only the middle area scrolls. This design aims to prevent the navigation bar from jumping mid-screen on iPhones (real-device scroll/keyboard behavior remains unverified outside local checks).
- **Fast Loading & Offline Vault:** Heavy sections (Saramrut text, Stotras, videos, modals) load only when needed, while a Service Worker (`vite-plugin-pwa` + `public/sw-custom.js`) caches core pages, images, and 2026 calendar data for offline use (subject to device browser storage quotas and OS cache limits). Devotees can also store their own MP3/MP4 bhajans inside the **Offline Vault** to play without mobile data once saved locally.
- **Small Express Server (`server.ts`):** Only fetches public uploads from the temple's YouTube channel (`@kumudinidabade`) and public photos from the temple's Google Photos album so the playlist and gallery stay up to date when online.
