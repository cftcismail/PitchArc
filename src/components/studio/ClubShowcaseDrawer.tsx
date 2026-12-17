"use client";

import React, { useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowRight,
  Building2,
  Compass,
  Globe2,
  MapPin,
  Search,
  Users,
  X,
} from "lucide-react";
import { ClubCrest, PlayerAvatar } from "@/components/brand/MediaBadges";
import { formatDistanceKm, formatFeeEur } from "@/lib/geo/formatters";
import { useStudioStore } from "@/store/useStudioStore";
import type { ClubNode, SquadMember } from "@/types/studio";

interface ClubShowcaseDrawerProps {
  open: boolean;
  onClose: () => void;
  onEditCoords: (club: ClubNode) => void;
}

type PosFilter = "ALL" | "GK" | "DEF" | "MID" | "FWD";

function getPosBucket(pos: string | null | undefined): PosFilter {
  const p = (pos || "").toLowerCase();
  if (/goal|keeper|gk/.test(p)) return "GK";
  if (/defend|back|cb|rb|lb/.test(p)) return "DEF";
  if (/mid|cm|dm|am/.test(p)) return "MID";
  if (/forw|strik|wing|attack|cf|rw|lw/.test(p)) return "FWD";
  return "ALL";
}

export function ClubShowcaseDrawer({
  open,
  onClose,
  onEditCoords,
}: ClubShowcaseDrawerProps) {
  const activeClubHub = useStudioStore((s) => s.activeClubHub);
  const loadPlayerJourney = useStudioStore((s) => s.loadPlayerJourney);

  const [posFilter, setPosFilter] = useState<PosFilter>("ALL");
  const [search, setSearch] = useState("");

  const squadList = useMemo(() => {
    const raw = activeClubHub?.squad || [];
    const q = search.trim().toLowerCase();
    return raw.filter((m) => {
      const matchesPos = posFilter === "ALL" || getPosBucket(m.position) === posFilter;
      const matchesQ =
        !q ||
        m.fullName.toLowerCase().includes(q) ||
        (m.position && m.position.toLowerCase().includes(q)) ||
        (m.nationality && m.nationality.toLowerCase().includes(q));
      return matchesPos && matchesQ;
    });
  }, [activeClubHub?.squad, posFilter, search]);

  const handleOpenPlayer = async (member: SquadMember) => {
    onClose();
    if (member.wikidataId) {
      void loadPlayerJourney(`wd-${member.wikidataId}`);
      return;
    }
    try {
      const res = await fetch(
        `/api/catalog/search?q=${encodeURIComponent(member.fullName)}&type=players`
      );
      if (res.ok) {
        const json = (await res.json()) as {
          items?: Array<{ id: string; slug: string; wikidataId: string | null; source: string }>;
        };
        const top = json.items?.[0];
        if (top) {
          void loadPlayerJourney(
            top.source === "wikidata" && top.wikidataId
              ? `wd-${top.wikidataId}`
              : top.slug || top.id
          );
          return;
        }
      }
    } catch {
      // ignore
    }
    void loadPlayerJourney(member.fullName.toLowerCase().replace(/\s+/g, "-"));
  };

  if (!activeClubHub) return null;
  const { club } = activeClubHub;

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#040812]/80 backdrop-blur-lg p-4"
        >
          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.97 }}
            transition={{ type: "spring", stiffness: 260, damping: 24 }}
            className="glass-panel-strong rounded-3xl w-full max-w-5xl max-h-[88vh] flex flex-col overflow-hidden border border-white/15 shadow-[0_30px_100px_rgba(0,0,0,0.85)]"
          >
            {/* Hero Stadium Banner */}
            <div
              className="relative px-6 py-6 border-b border-white/[0.08] overflow-hidden"
              style={{
                background: `radial-gradient(circle at 18% 30%, ${club.primaryColor}38 0%, rgba(11,17,30,0.95) 60%, #070B14 100%)`,
              }}
            >
              {club.stadiumImageUrl && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={club.stadiumImageUrl}
                  alt={club.stadium || club.name}
                  className="pointer-events-none absolute inset-0 w-full h-full object-cover opacity-15 mix-blend-luminosity"
                />
              )}

              <button
                type="button"
                onClick={onClose}
                className="absolute top-4 right-4 z-10 p-2 rounded-xl bg-[#070B14]/75 text-[#94A3B8] hover:text-[#F8FAFC] border border-white/10"
                aria-label="Close club showcase"
              >
                <X className="w-4 h-4" />
              </button>

              <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-5">
                <div className="flex items-center gap-4">
                  <ClubCrest
                    name={club.name}
                    shortCode={club.shortCode}
                    primaryColor={club.primaryColor}
                    logoUrl={club.logoUrl}
                    size="lg"
                    className="w-16 h-16 border-2 border-[#C8FF00]/70 shadow-[0_0_28px_rgba(200,255,0,0.28)]"
                  />
                  <div>
                    <div className="inline-flex items-center gap-1.5 text-[10px] font-mono-num uppercase tracking-wider text-[#00E5FF] mb-1">
                      <Building2 className="w-3 h-3" />
                      {club.leagueName || "World Football Club"}
                    </div>
                    <h2 className="font-display font-bold text-2xl sm:text-3xl text-[#F8FAFC] leading-tight">
                      {club.name}
                    </h2>
                    <div className="flex flex-wrap items-center gap-3 text-xs text-[#94A3B8] mt-1">
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5 text-[#C8FF00]" />
                        {club.stadium ? `${club.stadium} • ` : ""}
                        {club.city}, {club.country}
                      </span>
                      <span className="font-mono-num text-[11px] text-[#00E5FF]">
                        {club.latitude.toFixed(2)}°, {club.longitude.toFixed(2)}°
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onEditCoords(club);
                        }}
                        className="text-[11px] underline hover:text-[#C8FF00]"
                      >
                        Fix Location
                      </button>
                    </div>
                  </div>
                </div>

                {/* Club KPI Strip */}
                <div className="grid grid-cols-3 gap-2.5 shrink-0">
                  <div className="rounded-xl bg-[#070B14]/80 border border-white/10 px-3.5 py-2.5 text-center">
                    <div className="text-[9px] uppercase text-[#94A3B8]">Squad</div>
                    <div className="font-mono-num font-bold text-base text-[#00E5FF]">
                      {activeClubHub.squad?.length ?? 0}
                    </div>
                  </div>
                  <div className="rounded-xl bg-[#070B14]/80 border border-white/10 px-3.5 py-2.5 text-center">
                    <div className="text-[9px] uppercase text-[#94A3B8]">Transfers</div>
                    <div className="font-mono-num font-bold text-base text-[#C8FF00]">
                      {activeClubHub.incoming.length + activeClubHub.outgoing.length}
                    </div>
                  </div>
                  <div className="rounded-xl bg-[#070B14]/80 border border-white/10 px-3.5 py-2.5 text-center">
                    <div className="text-[9px] uppercase text-[#94A3B8]">Network</div>
                    <div className="font-mono-num font-bold text-base text-[#F8FAFC] whitespace-nowrap">
                      {activeClubHub.totalNetworkDistanceKm > 0
                        ? formatDistanceKm(activeClubHub.totalNetworkDistanceKm)
                        : formatFeeEur(activeClubHub.totalIncomingFeesEur)}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Toolbar: Position Filter + Search */}
            <div className="px-6 py-3 border-b border-white/[0.08] bg-[#070B14]/65 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-1.5">
                {(
                  [
                    { id: "ALL", label: "All Players" },
                    { id: "GK", label: "Goalkeepers" },
                    { id: "DEF", label: "Defenders" },
                    { id: "MID", label: "Midfielders" },
                    { id: "FWD", label: "Forwards" },
                  ] as const
                ).map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setPosFilter(p.id)}
                    className={`px-3 py-1 rounded-lg text-[11px] font-display font-bold transition-colors ${
                      posFilter === p.id
                        ? "bg-[#C8FF00] text-[#070B14]"
                        : "bg-white/[0.05] text-[#94A3B8] hover:text-[#F8FAFC]"
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2 px-3 h-8 w-64 rounded-lg bg-[#111827] border border-white/10">
                <Search className="w-3.5 h-3.5 text-[#94A3B8]" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search squad player..."
                  className="w-full bg-transparent text-xs text-[#F8FAFC] outline-none placeholder:text-[#94A3B8]/65"
                />
              </div>
            </div>

            {/* Rich Squad Grid */}
            <div className="flex-1 overflow-y-auto p-6">
              {squadList.length === 0 ? (
                <div className="text-center py-14 text-sm text-[#94A3B8] space-y-2">
                  <Users className="w-8 h-8 mx-auto text-[#00E5FF]/50" />
                  <p>No squad players matched this filter.</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {squadList.map((member) => (
                    <button
                      key={member.id}
                      type="button"
                      onClick={() => void handleOpenPlayer(member)}
                      className="group glass-panel rounded-2xl p-3.5 flex items-center gap-3.5 text-left hover:border-[#C8FF00]/65 hover:bg-white/[0.07] transition-all"
                    >
                      <PlayerAvatar
                        name={member.fullName}
                        photoUrl={member.photoUrl}
                        size="md"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          {member.number && (
                            <span className="font-mono-num text-[11px] font-bold text-[#C8FF00]">
                              #{member.number}
                            </span>
                          )}
                          <span className="font-display font-bold text-sm text-[#F8FAFC] group-hover:text-[#C8FF00] truncate transition-colors">
                            {member.fullName}
                          </span>
                        </div>
                        <div className="text-[11px] text-[#94A3B8] truncate mt-0.5">
                          {member.position || "Footballer"}
                        </div>
                        {member.nationality && (
                          <div className="inline-flex items-center gap-1 text-[10px] text-[#00E5FF]/85 mt-1">
                            <Globe2 className="w-3 h-3" />
                            {member.nationality}
                          </div>
                        )}
                      </div>
                      <ArrowRight className="w-4 h-4 text-[#94A3B8] group-hover:text-[#C8FF00] group-hover:translate-x-0.5 transition-all shrink-0" />
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="px-6 py-3 border-t border-white/[0.08] bg-[#070B14]/70 flex items-center justify-between text-xs text-[#94A3B8]">
              <span className="inline-flex items-center gap-1.5">
                <Compass className="w-3.5 h-3.5 text-[#C8FF00]" />
                Click any player to open their Broadcast Dossier & 3D Globe career flight
              </span>
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-1.5 rounded-lg bg-[#C8FF00] text-[#070B14] font-display font-bold text-xs"
              >
                View on 3D Globe
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
