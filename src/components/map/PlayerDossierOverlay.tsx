"use client";

import React, { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowRight,
  Award,
  Flame,
  Globe2,
  MapPin,
  Pause,
  Play,
  Sparkles,
  Trophy,
  X,
} from "lucide-react";
import { ClubCrest } from "@/components/brand/MediaBadges";
import { formatDistanceKm, formatFeeEur } from "@/lib/geo/formatters";
import { getTranslations } from "@/lib/i18n/translations";
import { useStudioStore } from "@/store/useStudioStore";
import type { ClubNode } from "@/types/studio";

const AUTO_START_SECONDS = 5;

export function PlayerDossierOverlay() {
  const journey = useStudioStore((s) => s.journey);
  const showDossier = useStudioStore((s) => s.showDossier);

  return (
    <AnimatePresence>
      {showDossier && <PlayerDossierCard key={journey.id} />}
    </AnimatePresence>
  );
}

function PlayerDossierCard() {
  const journey = useStudioStore((s) => s.journey);
  const setShowDossier = useStudioStore((s) => s.setShowDossier);
  const startJourneyFromDossier = useStudioStore((s) => s.startJourneyFromDossier);
  const language = useStudioStore((s) => s.language);
  const t = getTranslations(language);

  const [countdown, setCountdown] = useState(AUTO_START_SECONDS);
  const [autoStartPaused, setAutoStartPaused] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    if (autoStartPaused) return;
    if (countdown <= 0) {
      startJourneyFromDossier();
      return;
    }
    const timer = setTimeout(() => setCountdown((c) => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [autoStartPaused, countdown, startJourneyFromDossier]);

  // Chronological unique club chain for the mini crest-to-crest career ribbon
  const careerClubs = useMemo(() => {
    const list: Array<{ club: ClubNode; year: string }> = [];
    if (journey.transfers.length === 0) return list;
    list.push({
      club: journey.transfers[0].fromClub,
      year: journey.transfers[0].transferDate.slice(0, 4),
    });
    for (const t of journey.transfers) {
      list.push({
        club: t.toClub,
        year: t.transferDate.slice(0, 4),
      });
    }
    return list.slice(0, 7);
  }, [journey.transfers]);

  const currentClubNode =
    journey.transfers[journey.transfers.length - 1]?.toClub ?? null;
  const accentColor = currentClubNode?.primaryColor || "#C8FF00";

  const initials = journey.fullName
    .split(" ")
    .map((w) => w[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();

  const progressPct = ((AUTO_START_SECONDS - countdown) / AUTO_START_SECONDS) * 100;

  return (
    <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="absolute inset-0 z-30 flex items-center justify-center bg-[#040812]/78 backdrop-blur-lg p-4 overflow-y-auto"
        >
          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -18, scale: 0.96 }}
            transition={{ type: "spring", stiffness: 260, damping: 24 }}
            className="relative glass-panel-strong rounded-3xl w-full max-w-3xl shadow-[0_30px_100px_rgba(0,0,0,0.85)] border border-white/15 overflow-hidden"
          >
            {/* Top Broadcast Light Strip */}
            <div
              className="h-1 w-full"
              style={{
                background: `linear-gradient(90deg, #00E5FF, ${accentColor}, #C8FF00)`,
              }}
            />

            <button
              type="button"
              onClick={() => setShowDossier(false)}
              className="absolute top-4 right-4 z-20 p-2 rounded-xl bg-[#070B14]/70 text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-white/10 border border-white/10 transition-colors"
              aria-label="Close dossier"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="grid grid-cols-1 md:grid-cols-12">
              {/* LEFT COLUMN: Stadium-Lit Editorial Portrait */}
              <div
                className="relative md:col-span-5 flex flex-col justify-between p-5 sm:p-6 overflow-hidden border-b md:border-b-0 md:border-r border-white/[0.08]"
                style={{
                  background: `radial-gradient(circle at 50% 25%, ${accentColor}30 0%, rgba(11,17,30,0.95) 68%, #070B14 100%)`,
                }}
              >
                {/* Top Pill + Current Club Crest */}
                <div className="relative z-10 flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#070B14]/75 border border-white/15 text-[10px] font-mono-num font-bold uppercase tracking-wider text-[#C8FF00]">
                    <Sparkles className="w-3 h-3" />
                    Broadcast Profile
                  </span>
                  {currentClubNode && (
                    <ClubCrest
                      name={currentClubNode.name}
                      shortCode={currentClubNode.shortCode}
                      primaryColor={currentClubNode.primaryColor}
                      logoUrl={currentClubNode.logoUrl}
                      size="sm"
                    />
                  )}
                </div>

                {/* Editorial Portrait Frame */}
                <div className="relative z-10 my-4 flex items-center justify-center">
                  <div className="relative w-44 h-52 sm:w-48 sm:h-56 rounded-2xl overflow-hidden bg-gradient-to-b from-white/[0.06] to-[#070B14]/90 border border-white/15 shadow-[0_16px_45px_rgba(0,0,0,0.65)] flex items-end justify-center">
                    {journey.photoUrl && !imgFailed ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={journey.photoUrl}
                        alt={journey.fullName}
                        onError={() => setImgFailed(true)}
                        className="w-full h-full object-cover object-top"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center font-display font-bold text-5xl text-[#F8FAFC]/80">
                        {initials}
                      </div>
                    )}
                    <div
                      className="pointer-events-none absolute inset-x-0 bottom-0 h-16"
                      style={{
                        background:
                          "linear-gradient(to top, rgba(7,11,20,0.95), transparent)",
                      }}
                    />
                    {journey.marketValueEur != null && (
                      <div className="absolute bottom-2.5 left-2.5 right-2.5 flex items-center justify-between px-2.5 py-1 rounded-lg bg-[#070B14]/85 border border-[#C8FF00]/35 backdrop-blur-md">
                        <span className="text-[9px] uppercase tracking-wider text-[#94A3B8]">
                          Market Value
                        </span>
                        <span className="font-mono-num font-bold text-xs text-[#C8FF00]">
                          {formatFeeEur(journey.marketValueEur)}
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Bottom Identity Tags */}
                <div className="relative z-10 flex flex-wrap items-center justify-center gap-1.5">
                  {journey.position && (
                    <span className="px-2.5 py-1 rounded-lg bg-white/[0.06] border border-white/10 text-[11px] font-medium text-[#F8FAFC]">
                      {journey.position}
                    </span>
                  )}
                  {journey.nationality && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/[0.06] border border-white/10 text-[11px] text-[#94A3B8]">
                      <Globe2 className="w-3 h-3 text-[#00E5FF]" />
                      {journey.nationality}
                    </span>
                  )}
                </div>
              </div>

              {/* RIGHT COLUMN: Editorial Career Story, Crest Ribbon, Stats & Trophies */}
              <div className="md:col-span-7 p-5 sm:p-6 flex flex-col justify-between gap-4">
                <div className="space-y-4">
                  {/* Giant Name & Club Subtitle */}
                  <div className="pr-8">
                    <h2 className="font-display font-bold text-2xl sm:text-3xl tracking-tight text-[#F8FAFC] leading-none">
                      {journey.fullName}
                    </h2>
                    <p className="text-xs text-[#94A3B8] mt-1.5">
                      {currentClubNode
                        ? `${currentClubNode.name} • ${currentClubNode.city}, ${currentClubNode.country}`
                        : journey.currentClub || "International Footballer"}
                    </p>
                  </div>

                  {/* Mini Crest-to-Crest Career Ribbon */}
                  {careerClubs.length > 1 && (
                    <div className="rounded-xl bg-[#070B14]/70 border border-white/[0.07] px-3 py-2.5">
                      <div className="text-[9px] font-mono-num uppercase tracking-wider text-[#94A3B8] mb-2">
                        Career Route Preview
                      </div>
                      <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                        {careerClubs.map((stop, idx) => (
                          <React.Fragment key={`${stop.club.id}-${idx}`}>
                            <div className="flex flex-col items-center shrink-0">
                              <ClubCrest
                                name={stop.club.name}
                                shortCode={stop.club.shortCode}
                                primaryColor={stop.club.primaryColor}
                                logoUrl={stop.club.logoUrl}
                                size="xs"
                              />
                              <span className="text-[9px] font-mono-num text-[#94A3B8] mt-1">
                                {stop.year}
                              </span>
                            </div>
                            {idx < careerClubs.length - 1 && (
                              <ArrowRight className="w-3 h-3 text-[#C8FF00]/70 shrink-0 mb-3" />
                            )}
                          </React.Fragment>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Structured Editorial Bio Quote */}
                  {journey.bioSummary && (
                    <div className="relative pl-3.5 border-l-2 border-[#C8FF00]/70">
                      <p className="text-xs sm:text-[13px] text-[#F8FAFC]/88 leading-relaxed">
                        {journey.bioSummary}
                      </p>
                    </div>
                  )}

                  {/* 4 Key Broadcast Stat Tiles */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    <div className="rounded-xl bg-[#070B14]/80 border border-white/[0.08] p-2.5">
                      <div className="text-[9px] uppercase tracking-wider text-[#94A3B8]">
                        Transfers
                      </div>
                      <div className="font-mono-num font-bold text-sm text-[#F8FAFC] mt-0.5">
                        {journey.transfers.length} Moves
                      </div>
                    </div>
                    <div className="rounded-xl bg-[#070B14]/80 border border-white/[0.08] p-2.5">
                      <div className="text-[9px] uppercase tracking-wider text-[#94A3B8]">
                        Distance
                      </div>
                      <div className="font-mono-num font-bold text-xs sm:text-sm text-[#00E5FF] mt-0.5 inline-flex items-center gap-1 whitespace-nowrap">
                        <MapPin className="w-3 h-3 shrink-0" />
                        {formatDistanceKm(journey.totalDistanceKm)}
                      </div>
                    </div>
                    <div className="rounded-xl bg-[#070B14]/80 border border-white/[0.08] p-2.5">
                      <div className="text-[9px] uppercase tracking-wider text-[#94A3B8]">
                        Total Fees
                      </div>
                      <div className="font-mono-num font-bold text-sm text-[#C8FF00] mt-0.5">
                        {formatFeeEur(journey.totalFeesEur)}
                      </div>
                    </div>
                    <div className="rounded-xl bg-[#070B14]/80 border border-white/[0.08] p-2.5">
                      <div className="text-[9px] uppercase tracking-wider text-[#94A3B8]">
                        {journey.careerGoals ? "Goals / Apps" : "Highlights"}
                      </div>
                      <div className="font-mono-num font-bold text-sm text-[#FFB020] mt-0.5 inline-flex items-center gap-1">
                        <Flame className="w-3 h-3 shrink-0" />
                        {journey.careerGoals
                          ? `${journey.careerGoals}/${journey.careerApps ?? "—"}`
                          : `${journey.achievements?.length ?? 0} Awards`}
                      </div>
                    </div>
                  </div>

                  {/* Trophy Cabinet */}
                  {journey.trophies && journey.trophies.length > 0 && (
                    <div>
                      <div className="flex items-center gap-1.5 text-[10px] font-display font-bold uppercase tracking-wider text-[#FFB020] mb-1.5">
                        <Trophy className="w-3.5 h-3.5" />
                        Trophy Cabinet & Honors
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {journey.trophies.slice(0, 5).map((trophy) => (
                          <span
                            key={trophy}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#FFB020]/10 border border-[#FFB020]/30 text-[11px] font-medium text-[#F8FAFC]"
                          >
                            <Award className="w-3 h-3 text-[#FFB020]" />
                            {trophy}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* Action Footer with Smooth Countdown Bar */}
                <div className="pt-3 border-t border-white/[0.08] space-y-2.5">
                  {!autoStartPaused && (
                    <div className="w-full h-1 rounded-full bg-white/10 overflow-hidden">
                      <div
                        className="h-full bg-[#C8FF00] transition-all duration-1000 ease-linear"
                        style={{ width: `${progressPct}%` }}
                      />
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-2.5">
                    <button
                      type="button"
                      onClick={() => setAutoStartPaused((p) => !p)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/[0.05] hover:bg-white/10 border border-white/10 text-xs text-[#94A3B8] hover:text-[#F8FAFC] transition-colors"
                    >
                      <Pause className="w-3.5 h-3.5" />
                      {autoStartPaused
                        ? "Keep reading"
                        : `${t.autoStartingIn} ${countdown}s`}
                    </button>

                    <button
                      type="button"
                      onClick={startJourneyFromDossier}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#C8FF00] hover:bg-[#d8ff45] text-[#070B14] font-display font-bold text-xs tracking-wide transition-all shadow-[0_0_24px_rgba(200,255,0,0.34)]"
                    >
                      <Play className="w-4 h-4 fill-current" />
                      {t.startAnimation}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        </motion.div>
  );
}
