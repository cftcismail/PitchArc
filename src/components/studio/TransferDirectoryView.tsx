"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  Building2,
  ChevronRight,
  Database,
  Globe2,
  Loader2,
  Search,
  Trophy,
  User,
} from "lucide-react";
import { ClubCrest, PlayerAvatar } from "@/components/brand/MediaBadges";
import { useStudioStore } from "@/store/useStudioStore";
import { formatFeeEur } from "@/lib/geo/formatters";
import type { CatalogSearchItem, DirectoryData } from "@/types/studio";

interface WorldLeagueItem {
  id: string;
  name: string;
  alternateName: string | null;
  division: number;
  badgeUrl: string | null;
  gender: string;
  season: string | null;
}

interface WorldTeamItem {
  id: string;
  externalApiId: number | null;
  name: string;
  shortCode: string;
  logoUrl: string | null;
  stadium: string | null;
  city: string;
  country: string;
  league: string;
  foundedYear: string | null;
}

export function TransferDirectoryView() {
  const loadPlayerJourney = useStudioStore((s) => s.loadPlayerJourney);
  const loadClubHub = useStudioStore((s) => s.loadClubHub);

  const [query, setQuery] = useState("");
  const [selectedLeague, setSelectedLeague] = useState("");
  const [activeTab, setActiveTab] = useState<"world" | "players" | "clubs">("world");
  const [playerSort, setPlayerSort] = useState<"value" | "transfers" | "name">("value");
  const [data, setData] = useState<DirectoryData | null>(null);
  const [globalHits, setGlobalHits] = useState<CatalogSearchItem[]>([]);
  const [loading, setLoading] = useState(true);

  // World Country -> League -> Teams state
  const [countries, setCountries] = useState<string[]>([]);
  const [countrySearch, setCountrySearch] = useState("");
  const [selectedCountry, setSelectedCountry] = useState("Turkey");
  const [worldLeagues, setWorldLeagues] = useState<WorldLeagueItem[]>([]);
  const [loadingLeagues, setLoadingLeagues] = useState(false);
  const [selectedWorldLeague, setSelectedWorldLeague] = useState<string>("");
  const [worldTeams, setWorldTeams] = useState<WorldTeamItem[]>([]);
  const [loadingTeams, setLoadingTeams] = useState(false);

  // Load 200+ world countries once
  useEffect(() => {
    fetch("/api/world?view=countries")
      .then((r) => (r.ok ? r.json() : null))
      .then((json: { countries?: string[] } | null) => {
        if (json?.countries) setCountries(json.countries);
      })
      .catch(() => {});
  }, []);

  // Load all football leagues for selected country
  useEffect(() => {
    if (!selectedCountry) return;
    let active = true;
    const loadLeagues = async () => {
      setLoadingLeagues(true);
      setWorldTeams([]);
      try {
        const res = await fetch(
          `/api/world?view=leagues&country=${encodeURIComponent(selectedCountry)}`
        );
        const json: { leagues?: WorldLeagueItem[] } | null = res.ok
          ? await res.json()
          : null;
        if (!active) return;
        const list = json?.leagues || [];
        setWorldLeagues(list);
        setSelectedWorldLeague(list.length > 0 ? list[0].name : "");
      } catch {
        if (active) setWorldLeagues([]);
      } finally {
        if (active) setLoadingLeagues(false);
      }
    };
    void loadLeagues();
    return () => {
      active = false;
    };
  }, [selectedCountry]);

  // Load all teams for selected league
  useEffect(() => {
    if (!selectedWorldLeague) return;
    let active = true;
    const loadTeams = async () => {
      setLoadingTeams(true);
      try {
        const res = await fetch(
          `/api/world?view=teams&league=${encodeURIComponent(selectedWorldLeague)}`
        );
        const json: { teams?: WorldTeamItem[] } | null = res.ok
          ? await res.json()
          : null;
        if (active) setWorldTeams(json?.teams || []);
      } catch {
        if (active) setWorldTeams([]);
      } finally {
        if (active) setLoadingTeams(false);
      }
    };
    void loadTeams();
    return () => {
      active = false;
    };
  }, [selectedWorldLeague]);

  // Load Supabase directory + live search
  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await fetch(
          `/api/directory?q=${encodeURIComponent(query)}&league=${encodeURIComponent(selectedLeague)}`,
          { signal: controller.signal }
        );
        if (res.ok) {
          const json = (await res.json()) as DirectoryData;
          setData(json);
        }

        if (query.trim().length >= 2) {
          const liveType = activeTab === "players" ? "players" : activeTab === "clubs" ? "clubs" : "all";
          const liveRes = await fetch(
            `/api/catalog/search?q=${encodeURIComponent(query)}&type=${liveType}`,
            { signal: controller.signal }
          );
          if (liveRes.ok) {
            const liveJson = (await liveRes.json()) as { items: CatalogSearchItem[] };
            setGlobalHits(
              (liveJson.items || []).filter((i) => i.source === "wikidata")
            );
          }
        } else {
          setGlobalHits([]);
        }
      } catch {
        // aborted
      } finally {
        setLoading(false);
      }
    }, 200);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, selectedLeague, activeTab]);

  const filteredCountries = useMemo(() => {
    const q = countrySearch.trim().toLowerCase();
    return q
      ? countries.filter((c) => c.toLowerCase().includes(q))
      : countries;
  }, [countries, countrySearch]);

  const filteredWorldTeams = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q
      ? worldTeams.filter(
          (t) =>
            t.name.toLowerCase().includes(q) ||
            t.city.toLowerCase().includes(q) ||
            (t.stadium && t.stadium.toLowerCase().includes(q))
        )
      : worldTeams;
  }, [worldTeams, query]);

  const sortedPlayers = useMemo(() => {
    const list = [...(data?.players || [])];
    if (playerSort === "value") {
      list.sort((a, b) => (b.marketValueEur ?? 0) - (a.marketValueEur ?? 0));
    } else if (playerSort === "transfers") {
      list.sort((a, b) => b.transferCount - a.transferCount);
    } else {
      list.sort((a, b) => a.title.localeCompare(b.title));
    }
    return list;
  }, [data?.players, playerSort]);

  return (
    <div className="absolute inset-0 z-30 bg-[#070B14]/96 backdrop-blur-xl overflow-y-auto p-5 sm:p-8">
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Header & Universal Search */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-white/[0.08] pb-5">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-mono-num text-[#FFB020] uppercase tracking-wider mb-1">
              <Database className="w-3.5 h-3.5" />
              200+ Countries • Every League • Every Club & Squad
            </div>
            <h1 className="font-display font-bold text-2xl sm:text-3xl text-[#F8FAFC]">
              Global World Leagues, Clubs & Players Directory
            </h1>
            <p className="text-xs sm:text-sm text-[#94A3B8] mt-1">
              Browse any country&apos;s leagues (1st, 2nd, 3rd divisions) or search any club or footballer worldwide to open their live squad & 3D Globe journey.
            </p>
          </div>

          <div className="flex items-center gap-2 w-full md:w-96 h-10 px-3.5 rounded-xl bg-[#111827] border border-white/10 focus-within:border-[#C8FF00]/60">
            <Search className="w-4 h-4 text-[#94A3B8]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search any club or player worldwide (Sakaryaspor, Wrexham...)"
              className="w-full bg-transparent text-xs sm:text-sm text-[#F8FAFC] outline-none placeholder:text-[#94A3B8]/70"
            />
            {loading && <Loader2 className="w-4 h-4 animate-spin text-[#C8FF00]" />}
          </div>
        </div>

        {/* Mode Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex rounded-xl bg-[#111827] p-1 border border-white/[0.08]">
            <button
              type="button"
              onClick={() => setActiveTab("world")}
              className={`flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-xs font-display font-bold transition-colors ${
                activeTab === "world"
                  ? "bg-[#C8FF00] text-[#070B14]"
                  : "text-[#94A3B8] hover:text-[#F8FAFC]"
              }`}
            >
              <Globe2 className="w-3.5 h-3.5" />
              World Countries & Leagues ({countries.length || "200+"})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("players")}
              className={`flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-xs font-display font-bold transition-colors ${
                activeTab === "players"
                  ? "bg-[#C8FF00] text-[#070B14]"
                  : "text-[#94A3B8] hover:text-[#F8FAFC]"
              }`}
            >
              <User className="w-3.5 h-3.5" />
              Featured Players ({data?.players.length ?? 0})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("clubs")}
              className={`flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-xs font-display font-bold transition-colors ${
                activeTab === "clubs"
                  ? "bg-[#00E5FF] text-[#070B14]"
                  : "text-[#94A3B8] hover:text-[#F8FAFC]"
              }`}
            >
              <Building2 className="w-3.5 h-3.5" />
              Cached Clubs ({data?.clubs.length ?? 0})
            </button>
          </div>

          {activeTab === "clubs" && data?.leagues && (
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setSelectedLeague("")}
                className={`px-2.5 py-1 rounded-full text-[11px] font-medium border transition-colors ${
                  selectedLeague === ""
                    ? "bg-[#C8FF00]/15 text-[#C8FF00] border-[#C8FF00]/45"
                    : "bg-white/[0.04] text-[#94A3B8] border-white/10 hover:text-[#F8FAFC]"
                }`}
              >
                All Leagues
              </button>
              {data.leagues.map((lg) => (
                <button
                  key={lg.id}
                  type="button"
                  onClick={() => setSelectedLeague(lg.id)}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-medium border transition-colors ${
                    selectedLeague === lg.id
                      ? "bg-[#00E5FF]/15 text-[#00E5FF] border-[#00E5FF]/45"
                      : "bg-white/[0.04] text-[#94A3B8] border-white/10 hover:text-[#F8FAFC]"
                  }`}
                >
                  {lg.name} ({lg.clubCount})
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Live Global Search Results Banner when typing */}
        {globalHits.length > 0 && (
          <div className="rounded-2xl p-4 bg-[#00E5FF]/[0.06] border border-[#00E5FF]/25 space-y-3">
            <div className="flex items-center gap-2 text-xs font-display font-bold text-[#00E5FF]">
              <Globe2 className="w-4 h-4" />
              Global Live Matches — Click Any Club or Player to Auto-Sync & Open
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              {globalHits.map((hit) => (
                <button
                  key={`${hit.entityType}-${hit.id}`}
                  type="button"
                  onClick={() => {
                    if (hit.entityType === "club") {
                      const target = hit.wikidataId ? `wd-${hit.wikidataId}` : hit.slug || hit.id;
                      void loadClubHub(target);
                    } else {
                      void loadPlayerJourney(`wd-${hit.wikidataId}`);
                    }
                  }}
                  className="flex items-center gap-2.5 text-left p-3 rounded-xl bg-[#070B14]/85 border border-[#00E5FF]/25 hover:border-[#C8FF00] transition-colors"
                >
                  {hit.entityType === "club" ? (
                    <ClubCrest
                      name={hit.title}
                      shortCode={hit.badgeCode}
                      primaryColor={hit.accentColor}
                      logoUrl={hit.imageUrl}
                      size="sm"
                    />
                  ) : (
                    <PlayerAvatar name={hit.title} photoUrl={hit.imageUrl} size="sm" />
                  )}
                  <div className="min-w-0">
                    <div className="text-xs font-display font-bold text-[#F8FAFC] truncate">
                      {hit.title}
                    </div>
                    <div className="text-[10px] text-[#94A3B8] truncate mt-0.5">
                      {hit.subtitle}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* WORLD COUNTRIES -> LEAGUES -> TEAMS 3-COLUMN EXPLORER */}
        {activeTab === "world" ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Column 1: 200+ Countries */}
            <div className="lg:col-span-3 glass-panel rounded-2xl p-3.5 flex flex-col h-[560px]">
              <div className="text-[11px] font-display font-bold uppercase tracking-wider text-[#C8FF00] mb-2">
                1. Select Country ({countries.length})
              </div>
              <div className="flex items-center gap-2 px-2.5 h-8 rounded-lg bg-[#070B14]/85 border border-white/10 mb-2.5">
                <Search className="w-3.5 h-3.5 text-[#94A3B8]" />
                <input
                  type="text"
                  value={countrySearch}
                  onChange={(e) => setCountrySearch(e.target.value)}
                  placeholder="Filter country (Turkey, Japan...)"
                  className="w-full bg-transparent text-xs text-[#F8FAFC] outline-none placeholder:text-[#94A3B8]/65"
                />
              </div>
              <div className="flex-1 overflow-y-auto space-y-1 pr-1">
                {filteredCountries.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setSelectedCountry(c)}
                    className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium transition-colors text-left ${
                      selectedCountry === c
                        ? "bg-[#C8FF00]/15 text-[#C8FF00] border border-[#C8FF00]/45"
                        : "text-[#F8FAFC]/85 hover:bg-white/[0.06] border border-transparent"
                    }`}
                  >
                    <span className="truncate">{c}</span>
                    <ChevronRight className="w-3.5 h-3.5 opacity-60 shrink-0" />
                  </button>
                ))}
              </div>
            </div>

            {/* Column 2: All Leagues in Selected Country */}
            <div className="lg:col-span-3 glass-panel rounded-2xl p-3.5 flex flex-col h-[560px]">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-display font-bold uppercase tracking-wider text-[#00E5FF]">
                  2. {selectedCountry} Leagues
                </span>
                {loadingLeagues && <Loader2 className="w-3.5 h-3.5 animate-spin text-[#00E5FF]" />}
              </div>
              <div className="flex-1 overflow-y-auto space-y-1.5 pr-1">
                {!loadingLeagues && worldLeagues.length === 0 ? (
                  <div className="text-xs text-[#94A3B8] text-center py-10">
                    No football leagues indexed for {selectedCountry}. Use the top search bar to find any club directly!
                  </div>
                ) : (
                  worldLeagues.map((lg) => (
                    <button
                      key={lg.id}
                      type="button"
                      onClick={() => setSelectedWorldLeague(lg.name)}
                      className={`w-full flex items-center gap-2.5 p-2.5 rounded-xl text-left transition-all border ${
                        selectedWorldLeague === lg.name
                          ? "bg-[#00E5FF]/14 border-[#00E5FF]/55 text-[#F8FAFC]"
                          : "bg-[#0B1220]/60 border-white/[0.06] text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-white/[0.05]"
                      }`}
                    >
                      {lg.badgeUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={lg.badgeUrl}
                          alt={lg.name}
                          loading="lazy"
                          className="w-7 h-7 object-contain shrink-0"
                        />
                      ) : (
                        <Trophy className="w-4 h-4 text-[#FFB020] shrink-0" />
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-display font-bold text-[#F8FAFC] truncate">
                          {lg.name}
                        </div>
                        <div className="text-[10px] font-mono-num text-[#94A3B8] truncate">
                          {lg.division < 90 ? `Division ${lg.division}` : "Competition"}
                          {lg.season ? ` • ${lg.season}` : ""}
                        </div>
                      </div>
                    </button>
                  ))
                )}
              </div>
            </div>

            {/* Column 3: All Teams in Selected League */}
            <div className="lg:col-span-6 glass-panel rounded-2xl p-3.5 flex flex-col h-[560px]">
              <div className="flex items-center justify-between mb-2.5">
                <div>
                  <span className="text-[11px] font-display font-bold uppercase tracking-wider text-[#FFB020]">
                    3. {selectedWorldLeague || "League"} Teams ({filteredWorldTeams.length})
                  </span>
                  <p className="text-[10px] text-[#94A3B8]">
                    Click any club to open its live current squad & 3D Globe stadium
                  </p>
                </div>
                {loadingTeams && <Loader2 className="w-4 h-4 animate-spin text-[#C8FF00]" />}
              </div>

              <div className="flex-1 overflow-y-auto pr-1">
                {!loadingTeams && filteredWorldTeams.length === 0 ? (
                  <div className="text-xs text-[#94A3B8] text-center py-12">
                    Select a league on the left to list all teams, or search any club name in the top bar.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {filteredWorldTeams.map((team) => (
                      <button
                        key={team.id}
                        type="button"
                        onClick={() => void loadClubHub(`name-${encodeURIComponent(team.name)}`)}
                        className="group flex items-center gap-3 p-3 rounded-xl bg-[#0B1220]/75 hover:bg-white/[0.08] border border-white/[0.07] hover:border-[#C8FF00]/60 text-left transition-all"
                      >
                        <ClubCrest
                          name={team.name}
                          shortCode={team.shortCode}
                          logoUrl={team.logoUrl}
                          size="md"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="font-display font-bold text-xs text-[#F8FAFC] group-hover:text-[#C8FF00] truncate transition-colors">
                            {team.name}
                          </div>
                          <div className="text-[10px] text-[#94A3B8] truncate mt-0.5">
                            {[team.stadium, team.city].filter(Boolean).join(" • ") || team.country}
                          </div>
                        </div>
                        <ArrowRight className="w-3.5 h-3.5 text-[#94A3B8] group-hover:text-[#C8FF00] shrink-0" />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        ) : activeTab === "players" ? (
          <div className="space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-mono-num text-[#94A3B8]">
                Showing {sortedPlayers.length} featured career dossiers
              </span>
              <div className="inline-flex items-center gap-1 rounded-xl bg-[#111827] p-1 border border-white/[0.08]">
                {(
                  [
                    { id: "value", label: "Highest Value" },
                    { id: "transfers", label: "Most Transfers" },
                    { id: "name", label: "A–Z" },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setPlayerSort(opt.id)}
                    className={`px-2.5 py-1 rounded-lg text-[10px] font-mono-num transition-colors ${
                      playerSort === opt.id
                        ? "bg-[#C8FF00] text-[#070B14] font-bold"
                        : "text-[#94A3B8] hover:text-[#F8FAFC]"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {sortedPlayers.map((player) => (
              <button
                key={player.id}
                type="button"
                onClick={() => void loadPlayerJourney(player.slug || player.id)}
                className="group glass-panel rounded-2xl p-4 text-left hover:border-[#C8FF00]/60 hover:bg-[#111827]/90 transition-all flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[10px] font-mono-num px-2 py-0.5 rounded-full bg-[#C8FF00]/10 text-[#C8FF00]">
                      {player.transferCount} Transfers
                    </span>
                    <ArrowRight className="w-3.5 h-3.5 text-[#94A3B8] group-hover:text-[#C8FF00] group-hover:translate-x-0.5 transition-all" />
                  </div>
                  <div className="flex items-center gap-3 mt-1">
                    <PlayerAvatar
                      name={player.title}
                      photoUrl={player.imageUrl}
                      size="sm"
                    />
                    <div className="min-w-0">
                      <h3 className="font-display font-bold text-sm text-[#F8FAFC] group-hover:text-[#C8FF00] transition-colors truncate">
                        {player.title}
                      </h3>
                      <p className="text-[11px] text-[#94A3B8] mt-0.5 truncate">
                        {player.subtitle}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="mt-3 pt-2.5 border-t border-white/[0.07] flex items-center justify-between text-[11px] font-mono-num">
                  <span className="text-[#94A3B8]">{player.country}</span>
                  {player.marketValueEur != null && (
                    <span className="text-[#C8FF00] font-bold">
                      {formatFeeEur(player.marketValueEur)}
                    </span>
                  )}
                </div>
              </button>
            ))}
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {(data?.clubs || []).map((club) => (
              <button
                key={club.id}
                type="button"
                onClick={() => void loadClubHub(club.slug || club.id)}
                className="group glass-panel rounded-2xl p-4 text-left hover:border-[#00E5FF]/60 hover:bg-[#111827]/90 transition-all flex flex-col justify-between"
              >
                <div className="flex items-start gap-3">
                  <ClubCrest
                    name={club.title}
                    shortCode={club.badgeCode}
                    primaryColor={club.accentColor}
                    logoUrl={club.imageUrl}
                    size="md"
                  />
                  <div className="min-w-0">
                    <h3 className="font-display font-bold text-sm text-[#F8FAFC] group-hover:text-[#00E5FF] transition-colors truncate">
                      {club.title}
                    </h3>
                    <p className="text-[11px] text-[#94A3B8] truncate mt-0.5">
                      {club.subtitle}
                    </p>
                  </div>
                </div>

                <div className="mt-3 pt-2.5 border-t border-white/[0.07] flex items-center justify-between text-[11px] font-mono-num">
                  <span className="text-[#00E5FF]">{club.transferCount} Transfers</span>
                  <span className="text-[#94A3B8] group-hover:text-[#F8FAFC] inline-flex items-center gap-1">
                    Open Hub <ArrowRight className="w-3 h-3" />
                  </span>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
