# Kallanum Polisum (കള്ളനും പോലീസും)

A real-time multiplayer **3D tabletop web game** built with **Node.js, Express, Socket.io, HTML/CSS, and Three.js**. Designed with a warm, moody, photorealistic dark walnut tabletop aesthetic, folded paper slip tossing animations, real photo avatar support, and live **English | മലയാളം** bilingual switching.

Created by **[@__abdulla_anwer__](https://www.instagram.com/__abdulla_anwer__?gwpx=MXdrcDdwZmFzbWh4Mw==)**

---

## Features

- **Photorealistic 3D Tabletop (Three.js)**
  - Dark polished walnut table with procedural PBR wood grain, bump, and roughness mapping
  - Warm moody overhead pendant lamp lighting, soft real-time shadows, and floating dust motes
  - Tri-folded crinkled cotton paper slips with shuffle swirl, parabolic toss, bounce, and private 3D unfold animations
  - Seated player silhouettes and brushed-brass portrait frames with **Real Photo Avatar upload / camera capture** or realistic studio portrait presets
  - Dynamic seat spotlight/glow on Police reveal, speaking pulse, and accusation targets
- **Instant Bilingual Switcher (`English | മലയാളം`)**
  - Updates every button, role name, instruction, notification, popup, round reveal, admin log, and leaderboard live without reloading or disconnecting
  - Persists chosen language in `localStorage`
- **Multiplayer Room System (3 to 15 Players)**
  - 4-digit room code creation/joining + direct shareable invite links (`?room=1234`)
  - Automatic session reconnection if a mobile player refreshes or momentarily loses connection
  - Live **Host Admin Dashboard** (hidden from regular players): configure 1–10 rounds, pause/resume, kick inactive players, end game early, reset to lobby, live activity log (fair-play lock keeps roles secret until round reveal)
- **Exact Bilingual Role Hierarchy**
  - Always includes **Police (പോലീസ്)** (randomized 100, 120, 150, 180, or 200 pts) and **Thief (കള്ളൻ)** (0 pts; steals Police pts if Police guesses wrong!)
  - Remaining seats fill strictly in order from **King (250)** → **Queen (230)** → **Minister (210)** → **General (195)** → **Judge (180)** → **Merchant (170)** → **Doctor (160)** → **Teacher (150)** → **Farmer (140)** → **Artisan (130)** → **Coolie (120)** → **Guard (110)** → **Helper (100)**
- **Custom Audio System (`/api/audio-files`)**
  - Drop custom `thief-caught.mp3` and `thief-escaped.mp3` into `public/audio/`
  - Automatic server discovery (no code changes needed!), mobile touch unlock, Mute/Unmute toggle, and synthesized fallback sounds included out of the box
- **No-Build Local Three.js Serving**
  - Three.js is served directly from `node_modules/three/build` via `/vendor/three`, so there are no broken external CDN dependencies

---

## Project Structure

```text
kallanum-polisum/
├── server.js               # Express + Socket.io server & REST APIs (/api/audio-files, /api/roles, /api/health, /api/admin/overview)
├── package.json
├── render.yaml             # One-click Render.com Blueprint config
├── game/
│   ├── roles.js            # Authoritative role hierarchy & deck shuffling
│   └── roomManager.js      # Room lifecycle, reconnects, scoring, pause/resume, kick, activity log
└── public/
    ├── index.html          # Semantic HTML shell (Home, Game Room, Modals, Admin Drawer, Podium)
    ├── css/
    │   └── styles.css      # Dark walnut & brushed brass responsive mobile-first CSS
    ├── js/
    │   ├── i18n.js         # Complete English & Malayalam dictionary + localStorage
    │   ├── audio.js        # loadAudioFiles(), setStaticAudioMap(), mobile unlock & synth fallback
    │   ├── avatars.js      # Realistic preset portraits, photo upload compression & SVG emblems
    │   ├── table3d.js      # Three.js photorealistic tabletop scene
    │   └── app.js          # Socket.io client controller, confetti podium, admin panel
    ├── avatars/            # Optimized photorealistic studio portrait presets
    └── audio/              # Custom sound effects folder (thief-caught.mp3, thief-escaped.mp3)
```

---

## Run Locally

### Requirements
- **Node.js** 18+ (20 or 22 recommended)

### Steps
```bash
git clone <your-repo-url>
cd kallanum-polisum
npm install
npm start
```

Open **http://localhost:3000** in your browser. To test multiplayer locally, open 3 or more tabs (or use your phone on the same Wi-Fi network at `http://<YOUR_LAN_IP>:3000`).

For live reload during development:
```bash
npm run dev
```

---

## Custom Audio Integration

Place your own sound effect files in `public/audio/`:

- `public/audio/thief-caught.mp3` — Plays immediately when the Police catches the Thief.
- `public/audio/thief-escaped.mp3` — Plays immediately when the Police guesses wrong and the Thief escapes.

The server's `GET /api/audio-files` endpoint automatically scans `public/audio/` and prefers `.mp3` over default `.wav` files with the same base name—no restart or code edits required!

Default dramatic `.wav` effects (`thief-caught.wav` and `thief-escaped.wav`) are already included so audio works immediately out of the box.

---

## Deploy to Render.com (via GitHub)

### Option A: One-Click Blueprint (`render.yaml`)
1. Push this repository to **GitHub**.
2. Go to [Render Dashboard](https://dashboard.render.com) → **New** → **Blueprint**.
3. Connect your GitHub repository. Render reads `render.yaml` automatically and provisions the service with `ADMIN_KEY` generated for you.

### Option B: Manual Web Service
1. Push this repository to **GitHub**.
2. Go to Render → **New** → **Web Service** → select your repo.
3. Configure:
   - **Runtime**: `Node`
   - **Build Command**: `npm install`
   - **Start Command**: `npm start`
   - **Health Check Path**: `/api/health`
4. Optional Environment Variables:
   - `NODE_ENV=production`
   - `ADMIN_KEY=<your-secret-password>` (enables global server overview API at `GET /api/admin/overview` with header `x-admin-key: <your-secret-password>`)
5. Click **Create Web Service**. Your live HTTPS multiplayer link will be ready in ~2 minutes!

> **Note:** On Render's Free tier, idle services spin down after inactivity and wake up on the first visit (~30s). Because room state lives in memory for ultra-low latency, active matches run smoothly while players are connected.

---

## Role Points Quick Reference

| Role (EN) | Role (ML) | Points |
|-----------|-----------|--------|
| Police | പോലീസ് | 100 / 120 / 150 / 180 / 200 (random each round) |
| Thief | കള്ളൻ | 0 (steals Police pts if Police guesses wrong) |
| King | രാജാവ് | 250 |
| Queen | രാജ്ഞി | 230 |
| Minister | മന്ത്രി | 210 |
| General | സേനാപതി | 195 |
| Judge | ജഡ്ജി | 180 |
| Merchant | വ്യാപാരി | 170 |
| Doctor | ഡോക്ടർ | 160 |
| Teacher | അധ്യാപകൻ | 150 |
| Farmer | കർഷകൻ | 140 |
| Artisan | ശിൽപി | 130 |
| Coolie | കൂലി | 120 |
| Guard | കാവൽക്കാരൻ | 110 |
| Helper | സഹായി | 100 |

---

## Creator

Made by **@__abdulla_anwer__** — [Follow on Instagram](https://www.instagram.com/__abdulla_anwer__?gwpx=MXdrcDdwZmFzbWh4Mw==)
