"use client";

import React, { useEffect, useMemo, useState } from "react";
import { ArrowRightLeft, Check, Globe2, Link2, Loader2, Search, Trophy, X } from "lucide-react";
import { PlayerAvatar } from "@/components/brand/MediaBadges";
import { buildPlayerComparison } from "@/lib/analytics/playerCompare";
import { SEED_JOURNEYS } from "@/lib/data/seedPlayers";
import { useStudioStore } from "@/store/useStudioStore";
import type { CatalogSearchItem, PlayerJourney } from "@/types/studio";

interface ComparePlayersModalProps {
  open: boolean;
  initialOpponentSlug?: string | null;
  onClose: () => void;
}

const QUICK_COMPARE_TARGETS = [
  { slug: "erling-haaland", label: "Erling Haaland" },
  { slug: "victor-osimhen", label: "Victor Osimhen" },
  { slug: "kylian-mbappe", label: "Kylian Mbappé" },
  { slug: "mauro-icardi", label: "Mauro Icardi" },
  { slug: "arda-guler", label: "Arda Güler" },
];

export function ComparePlayersModal({
  open,
  initialOpponentSlug,
  onClose,
}: ComparePlayersModalProps) {
  const journey = useStudioStore((s) => s.journey);
  const loadPlayerJourney = useStudioStore((s) => s.loadPlayerJourney);

  const defaultRight = useMemo(
    () =>
      SEED_JOURNEYS.find((p) => p.id !== journey.id) ||
      SEED_JOURNEYS[0],
    [journey.id]
  );

  const [rightJourney, setRightJourney] = useState<PlayerJourney>(defaultRight);
  const [loadingRight, setLoadingRight] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<CatalogSearchItem[]>([]);
  const [searching, setSearching] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  useEffect(() => {
    if (!open || !initialOpponentSlug) return;
    let active = true;
    const loadInitial = async () => {
      setLoadingRight(true);
      try {
        const res = await fetch(
          `/api/players/${encodeURIComponent(initialOpponentSlug)}/journey`
        );
        if (res.ok && active) {
          const data = (await res.json()) as PlayerJourney;
          setRightJourney(data);
        }
      } finally {
        if (active) setLoadingRight(false);
      }
    };
    void loadInitial();
    return () => {
      active = false;
    };
  }, [open, initialOpponentSlug]);

  useEffect(() => {
    if (!open || searchQuery.trim().length < 2) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const res = await fetch(
          `/api/catalog/search?type=players&q=${encodeURIComponent(searchQuery)}`,
          { signal: controller.signal }
        );
        if (res.ok) {
          const data = (await res.json()) as { items?: CatalogSearchItem[] };
          setSearchResults(data.items || []);
        }
      } catch {
        // aborted
      } finally {
        setSearching(false);
      }
    }, 200);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [open, searchQuery]);

  if (!open) return null;

  const selectOpponent = async (idOrSlug: string) => {
    setLoadingRight(true);
    setSearchQuery("");
    setSearchResults([]);
    try {
      const res = await fetch(`/api/players/${encodeURIComponent(idOrSlug)}/journey`);
      if (res.ok) {
        const data = (await res.json()) as PlayerJourney;
        setRightJourney(data);
      }
    } finally {
      setLoadingRight(false);
    }
  };

  const handleCopyCompareLink = async () => {
    if (typeof window === "undefined") return;
    const leftSlug = journey.slug || journey.id;
    const rightSlug = rightJourney.slug || rightJourney.id;
    const url = `${window.location.origin}/studio?player=${encodeURIComponent(leftSlug)}&compare=${encodeURIComponent(rightSlug)}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      // clipboard unavailable
    }
  };

  const rows = buildPlayerComparison(journey, rightJourney);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-md p-4">
      <div className="glass-panel-strong rounded-3xl w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden shadow-[0_30px_100px_rgba(0,0,0,0.85)] border border-white/15">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/[0.08]">
          <div className="flex items-center gap-2.5">
            <ArrowRightLeft className="w-4 h-4 text-[#C8FF00]" />
            <h3 className="font-display font-bold text-sm uppercase tracking-wider text-[#F8FAFC]">
              Head-to-Head Career Comparison
            </h3>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopyCompareLink}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/12 border border-white/10 text-[11px] font-medium text-[#F8FAFC] transition-colors"
            >
              {copiedLink ? (
                <>
                  <Check className="w-3.5 h-3.5 text-[#C8FF00]" />
                  <span className="text-[#C8FF00]">Copied Link</span>
                </>
              ) : (
                <>
                  <Link2 className="w-3.5 h-3.5 text-[#00E5FF]" />
                  <span>Share Compare</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-white/10 transition-colors"
              aria-label="Close comparison"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Opponent Picker Bar */}
        <div className="px-6 py-3 bg-[#070B14]/60 border-b border-white/[0.06] space-y-2.5">
          <div className="relative">
            <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-[#111827] border border-white/10 focus-within:border-[#00E5FF]">
              <Search className="w-3.5 h-3.5 text-[#94A3B8]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search any footballer to compare against..."
                className="w-full bg-transparent text-xs text-[#F8FAFC] placeholder:text-[#94A3B8]/60 outline-none"
              />
              {searching && <Loader2 className="w-3.5 h-3.5 animate-spin text-[#00E5FF]" />}
            </div>

            {searchQuery.trim().length >= 2 && searchResults.length > 0 && (
              <div className="absolute left-0 right-0 mt-1.5 z-30 rounded-xl bg-[#0B1220] border border-white/15 shadow-2xl max-h-52 overflow-y-auto divide-y divide-white/[0.05]">
                {searchResults.map((item) => {
                  const targetId =
                    item.source === "wikidata" && item.wikidataId
                      ? `wd-${item.wikidataId}`
                      : item.slug || String(item.externalApiId || item.id);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => void selectOpponent(targetId)}
                      className="w-full flex items-center justify-between px-3 py-2 text-left hover:bg-white/[0.06] transition-colors"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <PlayerAvatar name={item.title} photoUrl={item.imageUrl} size="xs" />
                        <div className="min-w-0">
                          <div className="text-xs font-medium text-[#F8FAFC] truncate">
                            {item.title}
                          </div>
                          <div className="text-[10px] text-[#94A3B8] truncate">
                            {item.subtitle}
                          </div>
                        </div>
                      </div>
                      <span className="text-[10px] font-mono-num text-[#00E5FF] shrink-0">
                        Compare
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[10px] font-mono-num uppercase text-[#94A3B8] mr-1">
              Quick Pick:
            </span>
            {QUICK_COMPARE_TARGETS.filter((p) => p.slug !== journey.slug).map((target) => (
              <button
                key={target.slug}
                type="button"
                onClick={() => void selectOpponent(target.slug)}
                className={`px-2.5 py-1 rounded-lg text-[10px] font-medium border transition-colors ${
                  rightJourney.slug === target.slug
                    ? "bg-[#00E5FF]/15 border-[#00E5FF]/50 text-[#00E5FF]"
                    : "bg-white/[0.04] border-white/10 text-[#94A3B8] hover:text-[#F8FAFC]"
                }`}
              >
                {target.label}
              </button>
            ))}
          </div>
        </div>

        {/* Comparison Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {/* Player Headers */}
          <div className="grid grid-cols-2 gap-4">
            <div className="flex items-center gap-3 p-3.5 rounded-2xl bg-[#C8FF00]/[0.06] border border-[#C8FF00]/30">
              <PlayerAvatar name={journey.fullName} photoUrl={journey.photoUrl} size="md" />
              <div className="min-w-0">
                <div className="text-[10px] font-mono-num uppercase text-[#C8FF00]">
                  Active Player
                </div>
                <div className="font-display font-bold text-sm text-[#F8FAFC] truncate">
                  {journey.fullName}
                </div>
                <div className="text-[11px] text-[#94A3B8] truncate">
                  {[journey.position, journey.currentClub].filter(Boolean).join(" • ")}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-[#00E5FF]/[0.06] border border-[#00E5FF]/30">
              <div className="flex items-center gap-3 min-w-0">
                {loadingRight ? (
                  <div className="w-12 h-12 rounded-full bg-[#111827] flex items-center justify-center shrink-0">
                    <Loader2 className="w-5 h-5 animate-spin text-[#00E5FF]" />
                  </div>
                ) : (
                  <PlayerAvatar
                    name={rightJourney.fullName}
                    photoUrl={rightJourney.photoUrl}
                    size="md"
                  />
                )}
                <div className="min-w-0">
                  <div className="text-[10px] font-mono-num uppercase text-[#00E5FF]">
                    Compared Player
                  </div>
                  <div className="font-display font-bold text-sm text-[#F8FAFC] truncate">
                    {rightJourney.fullName}
                  </div>
                  <div className="text-[11px] text-[#94A3B8] truncate">
                    {[rightJourney.position, rightJourney.currentClub]
                      .filter(Boolean)
                      .join(" • ")}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  const target = rightJourney.slug || rightJourney.id;
                  onClose();
                  void loadPlayerJourney(target);
                }}
                title="Load this player onto 3D Globe"
                className="shrink-0 p-2 rounded-xl bg-[#00E5FF]/15 hover:bg-[#00E5FF]/25 border border-[#00E5FF]/40 text-[#00E5FF] transition-colors"
              >
                <Globe2 className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Metric Rows */}
          <div className="space-y-2.5">
            {rows.map((row) => {
              const max = Math.max(row.leftValue, row.rightValue, 1);
              const leftPct = Math.round((row.leftValue / max) * 100);
              const rightPct = Math.round((row.rightValue / max) * 100);
              return (
                <div
                  key={row.key}
                  className="p-3 rounded-xl bg-[#0B1220]/75 border border-white/[0.06]"
                >
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span
                      className={`font-mono-num font-bold ${
                        row.winner === "left" ? "text-[#C8FF00]" : "text-[#F8FAFC]"
                      }`}
                    >
                      {row.leftDisplay}
                    </span>
                    <span className="text-[10px] font-display font-semibold uppercase tracking-wider text-[#94A3B8] inline-flex items-center gap-1">
                      {row.key === "trophies" && <Trophy className="w-3 h-3 text-[#FFB020]" />}
                      {row.label}
                    </span>
                    <span
                      className={`font-mono-num font-bold ${
                        row.winner === "right" ? "text-[#00E5FF]" : "text-[#F8FAFC]"
                      }`}
                    >
                      {row.rightDisplay}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2 h-1.5">
                    <div className="bg-white/[0.06] rounded-full overflow-hidden flex justify-end">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          row.winner === "left" ? "bg-[#C8FF00]" : "bg-white/30"
                        }`}
                        style={{ width: `${leftPct}%` }}
                      />
                    </div>
                    <div className="bg-white/[0.06] rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          row.winner === "right" ? "bg-[#00E5FF]" : "bg-white/30"
                        }`}
                        style={{ width: `${rightPct}%` }}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
