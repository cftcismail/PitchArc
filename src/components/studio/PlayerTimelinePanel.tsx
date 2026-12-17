"use client";

import React, { useMemo, useState } from "react";
import {
  ArrowRight,
  Building2,
  FileText,
  MapPin,
  Maximize2,
  Pencil,
  Plus,
  Search,
  Trophy,
  User,
  Users,
} from "lucide-react";
import { ClubCrest, PlayerAvatar } from "@/components/brand/MediaBadges";
import { useStudioStore } from "@/store/useStudioStore";
import { formatDistanceKm, formatFeeEur } from "@/lib/geo/formatters";
import type { ClubNode, SquadMember, TransferLeg } from "@/types/studio";

interface PlayerTimelinePanelProps {
  activeLegIndex: number;
  onEditClubCoords: (club: ClubNode) => void;
  onEditTransferLeg?: (leg: TransferLeg) => void;
  onOpenAddMilestone: () => void;
  onOpenClubShowcase?: () => void;
}

function classifyPositionGroup(pos: string | null | undefined): string {
  const p = (pos || "").toLowerCase();
  if (/goal|keeper|gk/.test(p)) return "Goalkeepers";
  if (/defend|back|cb|rb|lb/.test(p)) return "Defenders";
  if (/mid|cm|dm|am/.test(p)) return "Midfielders";
  if (/forw|strik|wing|attack|cf|rw|lw/.test(p)) return "Forwards";
  return "Squad Players";
}

export function PlayerTimelinePanel({
  activeLegIndex,
  onEditClubCoords,
  onEditTransferLeg,
  onOpenAddMilestone,
  onOpenClubShowcase,
}: PlayerTimelinePanelProps) {
  const journey = useStudioStore((s) => s.journey);
  const activeClubHub = useStudioStore((s) => s.activeClubHub);
  const jumpToLeg = useStudioStore((s) => s.jumpToLeg);
  const loadPlayerJourney = useStudioStore((s) => s.loadPlayerJourney);
  const setShowDossier = useStudioStore((s) => s.setShowDossier);

  const [clubUiState, setClubUiState] = useState<{
    clubId: string | null;
    tab: "transfers" | "squad";
    filter: string;
  }>({ clubId: null, tab: "squad", filter: "" });

  const currentClubId = activeClubHub?.club.id ?? null;
  const clubTab = clubUiState.clubId === currentClubId ? clubUiState.tab : "squad";
  const squadFilter = clubUiState.clubId === currentClubId ? clubUiState.filter : "";

  const setClubTab = (tab: "transfers" | "squad") =>
    setClubUiState((prev) => ({
      clubId: currentClubId,
      tab,
      filter: prev.clubId === currentClubId ? prev.filter : "",
    }));

  const setSquadFilter = (filter: string) =>
    setClubUiState((prev) => ({
      clubId: currentClubId,
      tab: prev.clubId === currentClubId ? prev.tab : "squad",
      filter,
    }));

  const groupedSquad = useMemo(() => {
    const raw = activeClubHub?.squad || [];
    const q = squadFilter.trim().toLowerCase();
    const filtered = q
      ? raw.filter(
          (m) =>
            m.fullName.toLowerCase().includes(q) ||
            (m.position && m.position.toLowerCase().includes(q)) ||
            (m.nationality && m.nationality.toLowerCase().includes(q))
        )
      : raw;

    const groups = new Map<string, SquadMember[]>();
    const order = ["Goalkeepers", "Defenders", "Midfielders", "Forwards", "Squad Players"];
    for (const label of order) groups.set(label, []);

    for (const member of filtered) {
      const g = classifyPositionGroup(member.position);
      groups.get(g)!.push(member);
    }

    return order
      .map((label) => ({ label, members: groups.get(label) || [] }))
      .filter((g) => g.members.length > 0);
  }, [activeClubHub?.squad, squadFilter]);

  const handleSelectSquadMember = async (member: SquadMember) => {
    // Direct Wikidata QID jump — instant career sync with zero extra search!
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
          const target =
            top.source === "wikidata" && top.wikidataId
              ? `wd-${top.wikidataId}`
              : top.slug || top.id;
          void loadPlayerJourney(target);
          return;
        }
      }
    } catch {
      // ignore
    }
    void loadPlayerJourney(member.fullName.toLowerCase().replace(/\s+/g, "-"));
  };

  return (
    <aside className="glass-panel rounded-2xl w-[290px] xl:w-[320px] max-h-[calc(100vh-195px)] flex flex-col overflow-hidden shadow-[0_16px_48px_rgba(0,0,0,0.55)]">
      {/* Header: Club Hub OR Player Profile */}
      <div className="p-4 border-b border-white/[0.08]">
        {activeClubHub ? (
          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <ClubCrest
                name={activeClubHub.club.name}
                shortCode={activeClubHub.club.shortCode}
                primaryColor={activeClubHub.club.primaryColor}
                logoUrl={activeClubHub.club.logoUrl}
                size="lg"
                className="border-2 border-[#00E5FF] shadow-[0_0_20px_rgba(0,229,255,0.25)]"
              />
              <div className="min-w-0">
                <div className="inline-flex items-center gap-1 text-[10px] font-mono-num uppercase text-[#00E5FF]">
                  <Building2 className="w-3 h-3" />
                  Club Hub & Squad
                </div>
                <h2 className="font-display font-bold text-base text-[#F8FAFC] truncate">
                  {activeClubHub.club.name}
                </h2>
                <p className="text-[11px] text-[#94A3B8] truncate">
                  {[
                    activeClubHub.club.stadium || activeClubHub.club.city,
                    activeClubHub.club.country,
                  ]
                    .filter(Boolean)
                    .join(" • ")}
                </p>
              </div>
            </div>

            {/* Expand Full Club Showcase Button */}
            {onOpenClubShowcase && (
              <button
                type="button"
                onClick={onOpenClubShowcase}
                className="w-full flex items-center justify-center gap-1.5 py-1.5 rounded-lg bg-[#00E5FF]/12 hover:bg-[#00E5FF]/22 border border-[#00E5FF]/35 text-[11px] font-display font-bold text-[#00E5FF] transition-colors"
              >
                <Maximize2 className="w-3.5 h-3.5" />
                Open Full Club & Squad View
              </button>
            )}

            {/* Club Sub-Tabs: Current Squad | Transfers */}
            <div className="grid grid-cols-2 gap-1 p-0.5 rounded-lg bg-[#070B14]/75 border border-white/[0.08]">
              <button
                type="button"
                onClick={() => setClubTab("squad")}
                className={`py-1.5 rounded-md text-[11px] font-display font-bold transition-colors inline-flex items-center justify-center gap-1 ${
                  clubTab === "squad"
                    ? "bg-[#00E5FF] text-[#070B14]"
                    : "text-[#94A3B8] hover:text-[#F8FAFC]"
                }`}
              >
                <Users className="w-3 h-3" />
                Squad ({activeClubHub.squad?.length ?? activeClubHub.players.length})
              </button>
              <button
                type="button"
                onClick={() => setClubTab("transfers")}
                className={`py-1.5 rounded-md text-[11px] font-display font-bold transition-colors ${
                  clubTab === "transfers"
                    ? "bg-[#C8FF00] text-[#070B14]"
                    : "text-[#94A3B8] hover:text-[#F8FAFC]"
                }`}
              >
                Transfers ({activeClubHub.incoming.length + activeClubHub.outgoing.length})
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-2.5">
            <div className="flex items-center gap-3">
              <PlayerAvatar
                name={journey.fullName}
                photoUrl={journey.photoUrl}
                size="md"
                className="shadow-[0_0_20px_rgba(200,255,0,0.18)]"
              />
              <div className="min-w-0 flex-1">
                <h2 className="font-display font-bold text-base text-[#F8FAFC] truncate">
                  {journey.fullName}
                </h2>
                <p className="text-[11px] text-[#94A3B8] truncate">
                  {[journey.position, journey.currentClub, journey.nationality]
                    .filter(Boolean)
                    .join(" • ")}
                </p>
                {journey.marketValueEur != null && (
                  <p className="text-[11px] mt-0.5 text-[#94A3B8]">
                    Value:{" "}
                    <span className="font-mono-num font-bold text-[#C8FF00]">
                      {formatFeeEur(journey.marketValueEur)}
                    </span>
                  </p>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowDossier(true)}
              className="w-full flex items-center justify-center gap-1.5 py-1.5 rounded-lg bg-white/[0.05] hover:bg-[#C8FF00]/15 hover:text-[#C8FF00] border border-white/[0.08] text-[11px] font-medium text-[#F8FAFC] transition-colors"
            >
              <FileText className="w-3.5 h-3.5 text-[#C8FF00]" />
              Open Player Dossier & Bio
            </button>
          </div>
        )}
      </div>

      {/* Body: Grouped Current Squad Roster OR Transfer Route Timeline */}
      {activeClubHub && clubTab === "squad" ? (
        <div className="flex-1 overflow-y-auto px-3 py-3 space-y-3">
          {/* Quick filter inside squad */}
          <div className="flex items-center gap-2 px-2.5 h-8 rounded-lg bg-[#070B14]/80 border border-white/10">
            <Search className="w-3.5 h-3.5 text-[#94A3B8] shrink-0" />
            <input
              type="text"
              value={squadFilter}
              onChange={(e) => setSquadFilter(e.target.value)}
              placeholder="Filter squad by name or position..."
              className="w-full bg-transparent text-[11px] text-[#F8FAFC] placeholder:text-[#94A3B8]/65 outline-none"
            />
          </div>

          {activeClubHub.players.length > 0 && !squadFilter && (
            <div className="pb-2 border-b border-white/[0.06]">
              <div className="text-[10px] font-mono-num uppercase text-[#C8FF00] px-1 mb-1.5">
                Featured Career Stories
              </div>
              <div className="space-y-1.5">
                {activeClubHub.players.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => void loadPlayerJourney(p.slug || p.id)}
                    className="w-full flex items-center gap-2.5 p-2 rounded-xl bg-[#C8FF00]/[0.07] hover:bg-[#C8FF00]/16 border border-[#C8FF00]/30 text-left transition-colors"
                  >
                    <PlayerAvatar name={p.fullName} photoUrl={p.photoUrl} size="xs" />
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-display font-bold text-[#F8FAFC] truncate">
                        {p.fullName}
                      </div>
                      <div className="text-[10px] text-[#94A3B8] truncate">
                        {[p.position, p.nationality].filter(Boolean).join(" • ")}
                      </div>
                    </div>
                    <ArrowRight className="w-3.5 h-3.5 text-[#C8FF00] shrink-0" />
                  </button>
                ))}
              </div>
            </div>
          )}

          {groupedSquad.length > 0 ? (
            <div className="space-y-3">
              {groupedSquad.map((group) => (
                <div key={group.label}>
                  <div className="flex items-center justify-between text-[10px] font-mono-num uppercase text-[#00E5FF] px-1 mb-1.5">
                    <span>{group.label}</span>
                    <span className="text-[#94A3B8]">{group.members.length}</span>
                  </div>
                  <div className="space-y-1.5">
                    {group.members.map((member) => (
                      <button
                        key={member.id}
                        type="button"
                        onClick={() => void handleSelectSquadMember(member)}
                        className="w-full flex items-center gap-2.5 p-2 rounded-xl bg-[#0B1220]/70 hover:bg-white/[0.08] border border-white/[0.06] hover:border-[#00E5FF]/40 text-left transition-colors group"
                      >
                        <PlayerAvatar
                          name={member.fullName}
                          photoUrl={member.photoUrl}
                          size="xs"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-medium text-[#F8FAFC] group-hover:text-[#C8FF00] truncate transition-colors">
                            {member.number ? `#${member.number} ` : ""}
                            {member.fullName}
                          </div>
                          <div className="text-[10px] text-[#94A3B8] truncate">
                            {[member.position, member.nationality].filter(Boolean).join(" • ")}
                          </div>
                        </div>
                        <User className="w-3 h-3 text-[#94A3B8] group-hover:text-[#C8FF00] shrink-0" />
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-xs text-[#94A3B8] text-center py-6">
              {squadFilter
                ? `No players matching "${squadFilter}".`
                : "No live squad rows found for this club yet. Search any player in the top bar to load their route!"}
            </div>
          )}
        </div>
      ) : (
        <>
          <div className="px-4 pt-3 pb-2 flex items-center justify-between">
            <div>
              <h3 className="font-display font-semibold text-xs text-[#F8FAFC] tracking-wide">
                {activeClubHub ? "Club Transfer Network" : "Career Transfer Timeline"}
              </h3>
              <p className="text-[10px] text-[#94A3B8]">
                {journey.transfers.length} transfers • Click any stop to focus
              </p>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto px-3 pb-3 space-y-2">
            {journey.transfers.map((leg, idx) => {
              const isActive = idx === activeLegIndex;
              const isHighFee = (leg.feeEur ?? 0) >= 50_000_000;
              const hasAchievement = (leg.achievements?.length ?? 0) > 0;

              return (
                <div
                  key={leg.id}
                  onClick={() => jumpToLeg(idx)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") jumpToLeg(idx);
                  }}
                  className={`group relative rounded-xl p-2.5 cursor-pointer transition-all border ${
                    isActive
                      ? "bg-[#C8FF00]/[0.09] border-[#C8FF00]/55 shadow-[0_0_24px_rgba(200,255,0,0.12)]"
                      : "bg-[#0B1220]/55 border-white/[0.06] hover:border-white/15 hover:bg-white/[0.04]"
                  }`}
                >
                  <div className="flex items-start gap-2.5">
                    <div
                      className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-mono-num font-bold shrink-0 mt-0.5 ${
                        isActive
                          ? "bg-[#C8FF00] text-[#070B14]"
                          : "bg-white/10 text-[#94A3B8]"
                      }`}
                    >
                      {idx + 1}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1">
                        <span
                          className={`text-[10px] font-mono-num font-medium truncate ${
                            isActive ? "text-[#C8FF00]" : "text-[#94A3B8]"
                          }`}
                        >
                          {leg.displayDate}
                          {leg.playerName ? ` • ${leg.playerName}` : ""}
                        </span>
                        <div className="flex items-center gap-1 shrink-0">
                          {hasAchievement && (
                            <span title="Has standout achievement highlight">
                              <Trophy className="w-3 h-3 text-[#FFB020]" />
                            </span>
                          )}
                          {onEditTransferLeg && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onEditTransferLeg(leg);
                              }}
                              title="Edit transfer fee, stats & achievement pop-up"
                              className="opacity-0 group-hover:opacity-100 p-0.5 rounded text-[#94A3B8] hover:text-[#C8FF00] transition-opacity"
                            >
                              <Pencil className="w-3 h-3" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onEditClubCoords(leg.toClub);
                            }}
                            title={`Fix coordinates for ${leg.toClub.name}`}
                            className="opacity-0 group-hover:opacity-100 p-0.5 rounded text-[#94A3B8] hover:text-[#00E5FF] transition-opacity"
                          >
                            <MapPin className="w-3 h-3" />
                          </button>
                        </div>
                      </div>

                      <div className="flex items-center gap-1 text-xs font-medium text-[#F8FAFC] mt-0.5 leading-tight">
                        <span className="truncate">{leg.fromClub.name}</span>
                        <ArrowRight className="w-3 h-3 text-[#94A3B8] shrink-0" />
                        <span className="truncate">{leg.toClub.name}</span>
                      </div>

                      <div className="flex items-center justify-between mt-1 text-[10px] text-[#94A3B8]">
                        <span
                          className={`font-mono-num ${
                            isHighFee ? "text-[#FFB020] font-semibold" : "text-[#94A3B8]"
                          }`}
                        >
                          {formatFeeEur(leg.feeEur, leg.transferType)} • {leg.toClub.country}
                        </span>
                        <span className="font-mono-num text-[#00E5FF]/85">
                          {formatDistanceKm(leg.distanceKm)}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}

      {/* Footer Totals + Add Custom Milestone */}
      <div className="p-3 border-t border-white/[0.08] bg-[#070B14]/55 space-y-2.5">
        <div className="flex items-center justify-between text-[11px] text-[#94A3B8]">
          <span>
            Fees:{" "}
            <strong className="font-mono-num text-[#F8FAFC]">
              {formatFeeEur(journey.totalFeesEur)}
            </strong>
          </span>
          <span>
            Distance:{" "}
            <strong className="font-mono-num text-[#00E5FF]">
              {formatDistanceKm(journey.totalDistanceKm)}
            </strong>
          </span>
        </div>

        <button
          type="button"
          onClick={onOpenAddMilestone}
          className="w-full flex items-center justify-center gap-1.5 py-2 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-xs font-medium text-[#F8FAFC] transition-colors"
        >
          <Plus className="w-3.5 h-3.5 text-[#C8FF00]" />
          Add Milestone / Custom Event
        </button>
      </div>
    </aside>
  );
}
