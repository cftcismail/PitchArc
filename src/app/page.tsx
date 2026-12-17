import Link from "next/link";
import { ArrowRight, ArrowRightLeft, Award, Globe2, Play, Shuffle, Sparkles, Video } from "lucide-react";
import { PitchArcLogo } from "@/components/brand/PitchArcLogo";
import { LanguageSwitcher } from "@/components/brand/LanguageSwitcher";
import { ClubCrest, PlayerAvatar } from "@/components/brand/MediaBadges";
import { HomeSpotlightSearch } from "@/components/home/HomeSpotlightSearch";
import { getSupabaseClient } from "@/lib/db/supabase";
import { SEED_JOURNEYS } from "@/lib/data/seedPlayers";
import { formatFeeEur } from "@/lib/geo/formatters";

export const revalidate = 300;

interface FeaturedPlayerCard {
  id: string;
  slug: string;
  fullName: string;
  position: string | null;
  nationality: string | null;
  currentClub: string | null;
  marketValueEur: number | null;
  photoUrl: string | null;
  transferCount: number;
}

interface FeaturedClubCard {
  id: string;
  slug: string;
  name: string;
  shortCode: string;
  primaryColor: string;
  city: string;
  country: string;
  logoUrl: string | null;
}

async function getHomeShowcaseData(): Promise<{
  players: FeaturedPlayerCard[];
  clubs: FeaturedClubCard[];
  counts: { players: number; clubs: number; transfers: number; achievements: number };
}> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    return {
      players: SEED_JOURNEYS.map((p) => ({
        id: p.id,
        slug: p.id,
        fullName: p.fullName,
        position: p.position ?? null,
        nationality: p.nationality ?? null,
        currentClub: p.currentClub ?? null,
        marketValueEur: p.marketValueEur ?? null,
        photoUrl: p.photoUrl ?? null,
        transferCount: p.transfers.length,
      })),
      clubs: [],
      counts: {
        players: SEED_JOURNEYS.length,
        clubs: 18,
        transfers: SEED_JOURNEYS.reduce((acc, p) => acc + p.transfers.length, 0),
        achievements: 6,
      },
    };
  }

  const [playersRes, clubsRes, pCount, cCount, tCount, aCount] = await Promise.all([
    supabase.rpc("search_pitcharc_catalog", {
      search_query: "",
      entity_filter: "players",
      max_results: 8,
    }),
    supabase
      .from("clubs")
      .select("id, slug, name, short_code, primary_color, city, country, logo_url")
      .in("slug", [
        "galatasaray",
        "fenerbahce",
        "besiktas",
        "real-madrid",
        "manchester-city",
        "fc-barcelona",
        "bayern-munich",
        "juventus",
        "liverpool",
        "psg",
      ]),
    supabase.from("players").select("id", { count: "exact", head: true }),
    supabase.from("clubs").select("id", { count: "exact", head: true }),
    supabase.from("transfers").select("id", { count: "exact", head: true }),
    supabase.from("player_achievements").select("id", { count: "exact", head: true }),
  ]);

  const players: FeaturedPlayerCard[] = (
    (playersRes.data as Array<Record<string, unknown>>) || []
  ).map((r) => ({
    id: String(r.id),
    slug: String(r.slug),
    fullName: String(r.title),
    position: String(r.subtitle || "").split(" • ")[0] || null,
    currentClub: String(r.subtitle || "").split(" • ")[1] || null,
    nationality: String(r.country || ""),
    marketValueEur: r.market_value_eur != null ? Number(r.market_value_eur) : null,
    photoUrl: r.image_url ? String(r.image_url) : null,
    transferCount: Number(r.transfer_count || 0),
  }));

  const clubs: FeaturedClubCard[] = (clubsRes.data || []).map((c) => ({
    id: c.id,
    slug: c.slug,
    name: c.name,
    shortCode: c.short_code,
    primaryColor: c.primary_color,
    city: c.city,
    country: c.country,
    logoUrl: c.logo_url,
  }));

  return {
    players,
    clubs,
    counts: {
      players: pCount.count ?? players.length,
      clubs: cCount.count ?? clubs.length,
      transfers: tCount.count ?? 0,
      achievements: aCount.count ?? 0,
    },
  };
}

export default async function HomePage() {
  const { players, clubs, counts } = await getHomeShowcaseData();
  const surpriseSlug =
    players.length > 0
      ? players[Math.min(players.length - 1, 2)].slug
      : "victor-osimhen";

  return (
    <div className="min-h-screen bg-[#070B14] text-[#F8FAFC] relative overflow-hidden">
      {/* Ambient Night Stadium Floodlights + Subtle SVG Flight Arcs */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div
          className="absolute -top-48 left-1/2 -translate-x-1/2 w-[1100px] h-[560px] rounded-full opacity-25 blur-3xl"
          style={{
            background:
              "radial-gradient(circle, rgba(200,255,0,0.32) 0%, rgba(0,229,255,0.16) 45%, transparent 72%)",
          }}
        />
        <svg
          viewBox="0 0 1440 520"
          fill="none"
          className="absolute top-12 left-1/2 -translate-x-1/2 w-[1440px] max-w-none opacity-30"
        >
          <path
            d="M160 410 Q 520 80, 920 260"
            stroke="url(#arcGrad1)"
            strokeWidth="2"
            strokeDasharray="6 6"
          />
          <path
            d="M420 380 Q 790 40, 1240 290"
            stroke="url(#arcGrad2)"
            strokeWidth="2.5"
          />
          <circle cx="160" cy="410" r="4" fill="#00E5FF" />
          <circle cx="920" cy="260" r="5" fill="#C8FF00" />
          <circle cx="420" cy="380" r="4" fill="#FFB020" />
          <circle cx="1240" cy="290" r="5" fill="#C8FF00" />
          <defs>
            <linearGradient id="arcGrad1" x1="160" y1="410" x2="920" y2="260" gradientUnits="userSpaceOnUse">
              <stop stopColor="#00E5FF" stopOpacity="0.2" />
              <stop offset="1" stopColor="#C8FF00" />
            </linearGradient>
            <linearGradient id="arcGrad2" x1="420" y1="380" x2="1240" y2="290" gradientUnits="userSpaceOnUse">
              <stop stopColor="#FFB020" stopOpacity="0.25" />
              <stop offset="1" stopColor="#00E5FF" />
            </linearGradient>
          </defs>
        </svg>
      </div>

      {/* Top Navigation */}
      <nav className="relative z-20 max-w-6xl mx-auto px-6 h-18 flex items-center justify-between border-b border-white/[0.06]">
        <PitchArcLogo size="md" />
        <div className="flex items-center gap-3">
          <LanguageSwitcher />
          <Link
            href="/studio?mode=directory"
            className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-white/[0.05] transition-colors"
          >
            <Globe2 className="w-3.5 h-3.5 text-[#00E5FF]" />
            Global Directory
          </Link>
          <Link
            href="/studio"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#C8FF00] hover:bg-[#d8ff45] text-[#070B14] font-display font-bold text-xs tracking-wide transition-all shadow-[0_0_24px_rgba(200,255,0,0.28)]"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            Explore 3D Globe
          </Link>
        </div>
      </nav>

      {/* Hero Section with Centered Spotlight Search */}
      <main className="relative z-10 max-w-6xl mx-auto px-6 pt-14 pb-20">
        <div className="text-center max-w-3xl mx-auto">
          <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-[#C8FF00]/10 border border-[#C8FF00]/25 text-[#C8FF00] text-[11px] font-mono-num mb-5">
            <Sparkles className="w-3.5 h-3.5" />
            <span>3D NIGHT GLOBE • GLOBAL SQUADS • ACHIEVEMENT POP-UPS</span>
          </div>

          <h1 className="font-display font-bold text-4xl sm:text-6xl tracking-tight leading-[1.05] text-[#F8FAFC]">
            Every transfer tells a{" "}
            <span className="text-[#C8FF00]">journey.</span>
          </h1>

          <p className="mt-4 text-sm sm:text-lg text-[#94A3B8] leading-relaxed max-w-2xl mx-auto">
            Search any footballer or club on Earth. Inspect their career dossier, watch
            their 3D globe journey with milestone achievements, and switch into Video Studio
            for 9:16 Reels or 16:9 YouTube export.
          </p>
        </div>

        {/* Centered Live Global Spotlight Search */}
        <div className="mt-9">
          <HomeSpotlightSearch />
        </div>

        {/* Live Database Pulse + 1-Click Launch */}
        <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5 text-[11px] font-mono-num">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#111827]/70 border border-white/10 text-[#94A3B8]">
            <span className="w-1.5 h-1.5 rounded-full bg-[#C8FF00] animate-pulse" />
            <span>
              <strong className="text-[#F8FAFC]">{counts.players}</strong> Players
            </span>
            <span className="text-white/20">•</span>
            <span>
              <strong className="text-[#F8FAFC]">{counts.clubs}</strong> Clubs
            </span>
            <span className="text-white/20">•</span>
            <span>
              <strong className="text-[#00E5FF]">{counts.transfers}</strong> Transfers
            </span>
            <span className="text-white/20">•</span>
            <span>
              <strong className="text-[#FFB020]">{counts.achievements}</strong> Milestones
            </span>
          </div>
          <Link
            href={`/studio?player=${encodeURIComponent(surpriseSlug)}`}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#00E5FF]/10 hover:bg-[#00E5FF]/20 border border-[#00E5FF]/35 text-[#00E5FF] transition-colors"
          >
            <Shuffle className="w-3 h-3" />
            Launch Featured Story
          </Link>
        </div>

        {/* Trending Career Journeys */}
        <section className="mt-16">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-display font-bold text-sm uppercase tracking-wider text-[#F8FAFC]">
                Trending Career Journeys
              </h2>
              <p className="text-xs text-[#94A3B8] mt-0.5">
                Click any player to open their Broadcast Dossier & 3D Globe Flight
              </p>
            </div>
            <Link
              href="/studio?mode=directory"
              className="text-xs font-mono-num text-[#C8FF00] hover:underline inline-flex items-center gap-1"
            >
              View All <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {players.map((player) => (
              <Link
                key={player.id}
                href={`/studio?player=${encodeURIComponent(player.slug)}`}
                className="group glass-panel rounded-2xl p-4 hover:border-[#C8FF00]/60 hover:bg-[#111827]/90 transition-all flex flex-col justify-between"
              >
                <div className="flex items-center gap-3">
                  <PlayerAvatar
                    name={player.fullName}
                    photoUrl={player.photoUrl}
                    size="md"
                  />
                  <div className="min-w-0">
                    <h3 className="font-display font-bold text-sm text-[#F8FAFC] group-hover:text-[#C8FF00] transition-colors truncate">
                      {player.fullName}
                    </h3>
                    <p className="text-[11px] text-[#94A3B8] truncate">
                      {[player.currentClub, player.nationality].filter(Boolean).join(" • ")}
                    </p>
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-white/[0.07] flex items-center justify-between text-[11px] font-mono-num">
                  <span className="text-[#00E5FF]">{player.transferCount} Transfers</span>
                  {player.marketValueEur != null ? (
                    <span className="text-[#C8FF00] font-bold">
                      {formatFeeEur(player.marketValueEur)}
                    </span>
                  ) : (
                    <span className="text-[#94A3B8]">Legend</span>
                  )}
                </div>
              </Link>
            ))}
          </div>
        </section>

        {/* Featured World & Süper Lig Clubs */}
        {clubs.length > 0 && (
          <section className="mt-14">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="font-display font-bold text-sm uppercase tracking-wider text-[#F8FAFC]">
                  Explore Club Squads & Transfer Networks
                </h2>
                <p className="text-xs text-[#94A3B8] mt-0.5">
                  Inspect full rosters, real club crests, and incoming/outgoing transfer arcs
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
              {clubs.map((club) => (
                <Link
                  key={club.id}
                  href={`/studio?club=${encodeURIComponent(club.slug)}`}
                  className="group glass-panel rounded-xl p-3 flex items-center gap-2.5 hover:border-[#00E5FF]/60 hover:bg-[#111827]/90 transition-all"
                >
                  <ClubCrest
                    name={club.name}
                    shortCode={club.shortCode}
                    primaryColor={club.primaryColor}
                    logoUrl={club.logoUrl}
                    size="sm"
                  />
                  <div className="min-w-0">
                    <div className="font-display font-bold text-xs text-[#F8FAFC] group-hover:text-[#00E5FF] truncate transition-colors">
                      {club.name}
                    </div>
                    <div className="text-[10px] text-[#94A3B8] truncate">
                      {club.city}, {club.country}
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}

        {/* Head-to-Head Career Rivalries */}
        <section className="mt-14">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-display font-bold text-sm uppercase tracking-wider text-[#F8FAFC]">
                Head-to-Head Career Rivalries
              </h2>
              <p className="text-xs text-[#94A3B8] mt-0.5">
                Compare transfer fees, distance traveled, goals, and trophies side-by-side
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
            {[
              {
                left: "victor-osimhen",
                right: "mauro-icardi",
                title: "Victor Osimhen vs Mauro Icardi",
                tag: "Süper Lig Strikers",
              },
              {
                left: "erling-haaland",
                right: "kylian-mbappe",
                title: "Erling Haaland vs Kylian Mbappé",
                tag: "World Superstars",
              },
              {
                left: "arda-guler",
                right: "jude-bellingham",
                title: "Arda Güler vs Jude Bellingham",
                tag: "Real Madrid Stars",
              },
            ].map((matchup) => (
              <Link
                key={matchup.title}
                href={`/studio?player=${encodeURIComponent(matchup.left)}&compare=${encodeURIComponent(matchup.right)}`}
                className="group glass-panel rounded-2xl p-4 hover:border-[#C8FF00]/60 hover:bg-[#111827]/90 transition-all flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <span className="text-[10px] font-mono-num uppercase text-[#00E5FF]">
                    {matchup.tag}
                  </span>
                  <div className="font-display font-bold text-sm text-[#F8FAFC] group-hover:text-[#C8FF00] truncate mt-0.5 transition-colors">
                    {matchup.title}
                  </div>
                </div>
                <div className="w-9 h-9 rounded-xl bg-[#C8FF00]/10 border border-[#C8FF00]/30 flex items-center justify-center shrink-0 text-[#C8FF00] group-hover:bg-[#C8FF00] group-hover:text-[#070B14] transition-colors">
                  <ArrowRightLeft className="w-4 h-4" />
                </div>
              </Link>
            ))}
          </div>
        </section>

        {/* 3 Core Experience Pillars */}
        <section className="mt-16 grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="glass-panel rounded-2xl p-5">
            <Globe2 className="w-5 h-5 text-[#C8FF00] mb-3" />
            <h3 className="font-display font-bold text-sm text-[#F8FAFC]">
              3D Night Earth Globe
            </h3>
            <p className="text-xs text-[#94A3B8] mt-1.5 leading-relaxed">
              Watch intercontinental career arcs glide across a 3D WebGL2 globe with real
              club crests, stadium markers, and smooth camera tracking.
            </p>
          </div>
          <div className="glass-panel rounded-2xl p-5">
            <Award className="w-5 h-5 text-[#FFB020] mb-3" />
            <h3 className="font-display font-bold text-sm text-[#F8FAFC]">
              Player Dossier & Achievement Pop-Ups
            </h3>
            <p className="text-xs text-[#94A3B8] mt-1.5 leading-relaxed">
              Every player opens with a rich broadcast dossier, followed by kinetic trophy
              and goal-record pop-ups at each club stop.
            </p>
          </div>
          <div className="glass-panel rounded-2xl p-5">
            <Video className="w-5 h-5 text-[#00E5FF] mb-3" />
            <h3 className="font-display font-bold text-sm text-[#F8FAFC]">
              On-Demand Video Editor Mode
            </h3>
            <p className="text-xs text-[#94A3B8] mt-1.5 leading-relaxed">
              Explore cleanly first—then click Video Editor anytime to lock 9:16 Reels or
              16:9 YouTube frames and export 60 FPS video in-browser.
            </p>
          </div>
        </section>
      </main>
    </div>
  );
}
