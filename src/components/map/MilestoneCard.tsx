"use client";

import React from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, Award, MapPin } from "lucide-react";
import {
  formatDistanceKm,
  formatFeeEur,
  formatFeeExact,
} from "@/lib/geo/formatters";
import type { JourneyPlaybackSample } from "@/lib/geo/arcBuilder";

interface MilestoneCardProps {
  sample: JourneyPlaybackSample | null;
  showFeeBadges: boolean;
}

export function MilestoneCard({ sample, showFeeBadges }: MilestoneCardProps) {
  if (!sample) return null;

  const { activeLeg, cumulativeDistanceKm } = sample;
  const isHighFee = (activeLeg.feeEur ?? 0) >= 50_000_000;

  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={activeLeg.id}
        initial={{ opacity: 0, y: 14, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: -10, scale: 0.97 }}
        transition={{ type: "spring", stiffness: 260, damping: 24 }}
        className="glass-panel-strong rounded-xl p-3.5 w-[290px] sm:w-[320px] shadow-[0_14px_40px_rgba(0,0,0,0.6)] pointer-events-auto"
      >
        {/* Top Milestone Badge */}
        <div className="flex items-center justify-between gap-2 mb-1.5">
          <span className="text-[10px] font-mono-num font-bold uppercase tracking-wider text-[#C8FF00]">
            TRANSFER MILESTONE: {activeLeg.displayDate}
          </span>
          {showFeeBadges && (
            <span
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono-num font-bold ${
                isHighFee
                  ? "bg-[#FFB020]/15 text-[#FFB020] border border-[#FFB020]/40"
                  : activeLeg.transferType === "LOAN"
                    ? "bg-[#00E5FF]/15 text-[#00E5FF] border border-[#00E5FF]/35"
                    : "bg-white/10 text-[#F8FAFC] border border-white/15"
              }`}
            >
              {isHighFee && <Award className="w-3 h-3" />}
              {formatFeeEur(activeLeg.feeEur, activeLeg.transferType)}
            </span>
          )}
        </div>

        {/* Route Title */}
        <div className="flex items-center gap-1.5 text-sm font-display font-bold text-[#F8FAFC] leading-snug">
          <span className="truncate">{activeLeg.fromClub.name}</span>
          <ArrowRight className="w-3.5 h-3.5 text-[#C8FF00] shrink-0" />
          <span className="truncate">{activeLeg.toClub.name}</span>
        </div>

        {/* Fee & Contract Metadata */}
        <div className="mt-2 space-y-1 text-[11px] text-[#94A3B8]">
          <div className="flex items-center justify-between gap-2">
            <span>
              Fee:{" "}
              <span className="font-mono-num text-[#F8FAFC]">
                {formatFeeExact(activeLeg.feeEur, activeLeg.transferType)}
              </span>
            </span>
            {activeLeg.contractNote && (
              <span className="text-[#94A3B8] truncate">{activeLeg.contractNote}</span>
            )}
          </div>

          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <span
                className="inline-block w-2 h-2 rounded-full"
                style={{ backgroundColor: activeLeg.fromClub.primaryColor }}
              />
              <span className="font-mono-num text-[#F8FAFC]">
                {activeLeg.fromClub.shortCode}
              </span>
              <span className="text-white/30">→</span>
              <span
                className="inline-block w-2 h-2 rounded-full"
                style={{ backgroundColor: activeLeg.toClub.primaryColor }}
              />
              <span className="font-mono-num text-[#F8FAFC]">
                {activeLeg.toClub.shortCode}
              </span>
            </div>

            <span className="inline-flex items-center gap-1 font-mono-num text-[#00E5FF]">
              <MapPin className="w-3 h-3" />
              {formatDistanceKm(cumulativeDistanceKm)}
            </span>
          </div>

          {activeLeg.statsNote && (
            <div className="pt-1.5 mt-1.5 border-t border-white/[0.08] text-[11px] text-[#F8FAFC]/85">
              Stats: <span className="text-[#94A3B8]">{activeLeg.statsNote}</span>
            </div>
          )}
        </div>
      </motion.div>
    </AnimatePresence>
  );
}
