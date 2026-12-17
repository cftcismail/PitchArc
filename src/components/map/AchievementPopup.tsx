"use client";

import React from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Award, Flame, Sparkles, Trophy } from "lucide-react";
import { ClubCrest } from "@/components/brand/MediaBadges";
import type { JourneyPlaybackSample } from "@/lib/geo/arcBuilder";
import type { AchievementBadgeType } from "@/types/studio";

interface AchievementPopupProps {
  sample: JourneyPlaybackSample | null;
}

function getBadgeVisual(type: AchievementBadgeType) {
  switch (type) {
    case "GOALS":
      return {
        icon: Flame,
        accent: "#C8FF00",
        bg: "rgba(200, 255, 0, 0.14)",
        border: "rgba(200, 255, 0, 0.55)",
        label: "GOALSCORING HIGHLIGHT",
      };
    case "RECORD":
      return {
        icon: Sparkles,
        accent: "#00E5FF",
        bg: "rgba(0, 229, 255, 0.14)",
        border: "rgba(0, 229, 255, 0.55)",
        label: "CAREER RECORD",
      };
    case "AWARD":
      return {
        icon: Award,
        accent: "#FFB020",
        bg: "rgba(255, 176, 32, 0.16)",
        border: "rgba(255, 176, 32, 0.6)",
        label: "INDIVIDUAL HONOR",
      };
    default:
      return {
        icon: Trophy,
        accent: "#FFB020",
        bg: "rgba(255, 176, 32, 0.16)",
        border: "rgba(255, 176, 32, 0.6)",
        label: "CLUB ACHIEVEMENT",
      };
  }
}

export function AchievementPopup({ sample }: AchievementPopupProps) {
  if (!sample) return null;

  const achievements = sample.activeLeg.achievements || [];
  // Pop in smoothly as the plane approaches & lands at the club (progress >= 0.65 or dwell phase)
  const shouldShow =
    achievements.length > 0 &&
    (sample.phase === "dwell" || sample.legFlightProgress >= 0.65);

  const featured = shouldShow ? achievements[0] : null;

  return (
    <AnimatePresence mode="wait">
      {featured && (
        <motion.div
          key={featured.id}
          initial={{ opacity: 0, y: 26, scale: 0.88 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -16, scale: 0.92 }}
          transition={{ type: "spring", stiffness: 320, damping: 22 }}
          className="pointer-events-none"
        >
          {(() => {
            const visual = getBadgeVisual(featured.badgeType);
            const Icon = visual.icon;
            return (
              <div
                className="glass-panel-strong rounded-2xl px-4 py-3 flex items-center gap-3.5 shadow-[0_18px_50px_rgba(0,0,0,0.72)] max-w-[360px]"
                style={{
                  borderColor: visual.border,
                  boxShadow: `0 0 32px ${visual.bg}, 0 18px 48px rgba(0,0,0,0.7)`,
                }}
              >
                <div
                  className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0"
                  style={{
                    backgroundColor: visual.bg,
                    border: `1px solid ${visual.border}`,
                  }}
                >
                  <Icon className="w-5 h-5" style={{ color: visual.accent }} />
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span
                      className="text-[9px] font-mono-num font-bold uppercase tracking-wider"
                      style={{ color: visual.accent }}
                    >
                      {visual.label}
                      {featured.year ? ` • ${featured.year}` : ""}
                    </span>
                  </div>
                  <div className="font-display font-bold text-sm text-[#F8FAFC] leading-snug mt-0.5">
                    {featured.title}
                  </div>
                  <div className="text-[11px] font-mono-num text-[#94A3B8] mt-0.5">
                    {featured.metricLabel}
                  </div>
                </div>

                <ClubCrest
                  name={sample.activeLeg.toClub.name}
                  shortCode={sample.activeLeg.toClub.shortCode}
                  primaryColor={sample.activeLeg.toClub.primaryColor}
                  logoUrl={sample.activeLeg.toClub.logoUrl}
                  size="sm"
                />
              </div>
            );
          })()}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
