# PitchArc (`pitcharc.io`)

> **Every transfer tells a journey.**

PitchArc is a browser-based geographic sports storytelling studio that turns football players' career transfer histories into **9:16 (Reels/TikTok/Shorts)** and **16:9 (YouTube/Web)** broadcast-grade map animation videos.

---

## Architecture (Cache-Aside + Browser Composite Export)

```mermaid
flowchart TD
    UI["Next.js 15 Studio (/studio)"] --> SearchAPI["GET /api/players/search"]
    UI --> JourneyAPI["GET /api/players/[id]/journey"]
    UI --> CoordsAPI["PATCH /api/clubs/[id]/coords"]

    JourneyAPI --> DB["Supabase PostgreSQL (Prisma)<br/>30-Day TTL Cache"]
    DB -- "Cache Miss" --> FootballAPI["API-Football v3"]
    FootballAPI --> Nominatim["Nominatim OSM Geocoder<br/>(1.1s Rate-Limited Queue)"]
    Nominatim --> DB

    UI --> Engine["MapLibre GL JS (WebGL2) + Turf.js"]
    Engine --> Composite["2D Composite Canvas (HUD + Watermark)"]
    Composite --> MediaRec["MediaRecorder (720p / 1080p MP4/WebM)"]
```

## Tech Stack

- **Framework:** Next.js 15 (App Router) + TypeScript + Tailwind CSS v4
- **Database & ORM:** Supabase PostgreSQL + Prisma (`Player`, `Club`, `Transfer`)
- **Map & Geo Math:** MapLibre GL JS (`preserveDrawingBuffer: true`) + Turf.js (`greatCircle`, `bearing`, `distance`)
- **UI & State:** Framer Motion (spring physics) + Zustand + Lucide Icons
- **Video Export:** HTML5 2D Composite Canvas + `MediaRecorder` API (zero server cost)

## Getting Started

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Configure environment variables (optional — built-in verified demo dataset works out of the box):**
   ```bash
   cp .env.example .env.local
   ```
   Fill in `DATABASE_URL` (Supabase PostgreSQL) and `API_FOOTBALL_KEY` to enable live external sync & caching, then run:
   ```bash
   npx prisma db push
   ```

3. **Run development server:**
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000) or jump straight to [http://localhost:3000/studio](http://localhost:3000/studio).

4. **Run unit tests & typecheck:**
   ```bash
   npm test
   npm run typecheck
   npm run build
   ```
