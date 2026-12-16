# EXPLAINME — Simple Guide to the Swami Darbar App

## What This App Does
This is the official spiritual web app (PWA) for **Shree Swami Samarth Seva Darbar, Jaysingpur** (`श्री स्वामी समर्थ सेवा दरबार, जयसिंगपूर`). Devotees can install it on their phone or open it in a browser in **Marathi or English**, and it keeps working **without internet** inside crowded temple events or on slow 2G/3G networks.

### The 5 Main Screens (Bottom Navigation)
1. **Calendar (`दिनदर्शिका`):** Shows monthly Marathi Panchang (Tithi, Paksha, Nakshatra, Sunrise/Sunset, Rahu Kaal), special highlights for the **9-day Datta Jayanti Saptah (Dec 16–24, 2026)**, and lets users save private daily notes on any date.
2. **Festivals (`सण`):** Lists all major festivals, Ekadashi, Sankashti Chaturthi, Pournima, Amavasya, and Swami special days from 2025 to 2030, plus the 9-day Datta Jayanti schedule.
3. **Saramrut (`सारामृत`):** Contains the complete **21 Adhyays of Shree Swami Charitra Saramrut** offline, with 3-day / 7-day / 21-day Parayan progress tracking, bookmarks, last-read auto-resume, text search, and day/night/parchment reading themes.
4. **Daily Seva (`नित्यसेवा`):** Includes an interactive **108 Japa Mala counter** (with vocal chant & temple bell sound), **Tarak Mantra** player, **19 offline Stotras & Mantras** (Stotra Sangrah), **Swaamirajmaaulii bhajan videos**, Aarti Sangrah, Agnihotra Vidhi, and Ganpati Atharvashirsha.
5. **Darbar & Muhurat (`केंद्र`):** Shows Jaysingpur Darbar address, daily Aarti timings, phone contacts, Google Maps/Instagram/Google Meet links, a live **Temple Photo Gallery**, Shubh Muhurats, and the 18 Seva Marg departments.

## How It Is Built Under the Hood
- **No Cloud Database:** There is no Firebase, Supabase, or remote user database. Everything personal (daily notes, Japa count, Parayan progress, and saved MP3/MP4 files) stays **100% on the user's own phone** using browser `localStorage` and `IndexedDB`.
- **Locked Mobile Screen Layout:** The top header and bottom navigation bar stay pinned to the top and bottom of the screen while only the middle area scrolls. This prevents the navigation bar from jumping mid-screen on iPhones.
- **Fast Loading & Offline Vault:** Heavy sections (Saramrut text, Stotras, videos, modals) load only when needed, while a Service Worker (`vite-plugin-pwa` + `public/sw-custom.js`) caches core pages, images, and 2026 calendar data for offline use. Devotees can also store their own MP3/MP4 bhajans inside the **Offline Vault** to play with zero mobile data.
- **Small Express Server (`server.ts`):** Only fetches public uploads from the temple's YouTube channel (`@kumudinidabade`) and public photos from the temple's Google Photos album so the playlist and gallery stay up to date when online.
