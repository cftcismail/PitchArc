"use client";

import React, { useMemo, useState } from "react";
import {
  Check,
  Copy,
  Download,
  Film,
  Image as ImageIcon,
  Loader2,
  Monitor,
  Smartphone,
  Sparkles,
} from "lucide-react";
import { useStudioStore } from "@/store/useStudioStore";
import { getTranslations } from "@/lib/i18n/translations";
import { formatDistanceKm, formatFeeEur } from "@/lib/geo/formatters";
import type { MapStyleId } from "@/types/studio";

interface ExportPanelProps {
  onExportClick: () => void;
  onSnapshotClick?: () => void;
}

const MAP_STYLES: Array<{ id: MapStyleId; label: string; subtitle: string }> = [
  { id: "globe-3d", label: "3D Globe", subtitle: "Night Earth Sphere" },
  { id: "stadium-dark", label: "Stadium 2D", subtitle: "Neon Volt & Midnight" },
  { id: "tactical-minimal", label: "Minimal", subtitle: "No Labels • Pure Arcs" },
];

export function ExportPanel({ onExportClick, onSnapshotClick }: ExportPanelProps) {
  const journey = useStudioStore((s) => s.journey);
  const aspectRatio = useStudioStore((s) => s.aspectRatio);
  const setAspectRatio = useStudioStore((s) => s.setAspectRatio);
  const quality = useStudioStore((s) => s.quality);
  const setQuality = useStudioStore((s) => s.setQuality);
  const mapStyle = useStudioStore((s) => s.mapStyle);
  const setMapStyle = useStudioStore((s) => s.setMapStyle);
  const cameraPitch = useStudioStore((s) => s.cameraPitch);
  const setCameraPitch = useStudioStore((s) => s.setCameraPitch);
  const showFeeBadges = useStudioStore((s) => s.showFeeBadges);
  const setShowFeeBadges = useStudioStore((s) => s.setShowFeeBadges);
  const showSafeFrame = useStudioStore((s) => s.showSafeFrame);
  const setShowSafeFrame = useStudioStore((s) => s.setShowSafeFrame);
  const storyHook = useStudioStore((s) => s.storyHook);
  const setStoryHook = useStudioStore((s) => s.setStoryHook);
  const enableExportAudio = useStudioStore((s) => s.enableExportAudio);
  const setEnableExportAudio = useStudioStore((s) => s.setEnableExportAudio);
  const exportAccentColor = useStudioStore((s) => s.exportAccentColor);
  const setExportAccentColor = useStudioStore((s) => s.setExportAccentColor);
  const language = useStudioStore((s) => s.language);
  const t = getTranslations(language);
  const isExporting = useStudioStore((s) => s.isExporting);
  const exportProgress = useStudioStore((s) => s.exportProgress);
  const exportStatusText = useStudioStore((s) => s.exportStatusText);

  const [copiedCaption, setCopiedCaption] = useState(false);

  const generatedCaption = useMemo(() => {
    const tagName = journey.fullName.toLowerCase().replace(/[^a-z0-9]/g, "");
    const clubs = journey.transfers.map((t) => t.toClub.shortCode).join(" → ");
    return `${journey.fullName}'s transfer journey: ${formatDistanceKm(
      journey.totalDistanceKm
    )} across ${journey.transfers.length} moves (${clubs}) • Total Fees: ${formatFeeEur(
      journey.totalFeesEur
    )}. Made with pitcharc.io #${tagName} #football #transfer #pitcharc`;
  }, [journey]);

  const handleCopyCaption = async () => {
    try {
      await navigator.clipboard.writeText(generatedCaption);
      setCopiedCaption(true);
      setTimeout(() => setCopiedCaption(false), 1800);
    } catch {
      // clipboard unavailable
    }
  };

  return (
    <aside className="glass-panel rounded-2xl w-[280px] xl:w-[300px] max-h-[calc(100vh-195px)] flex flex-col overflow-hidden shadow-[0_16px_48px_rgba(0,0,0,0.55)]">
      <div className="px-4 py-3 border-b border-white/[0.08] flex items-center justify-between">
        <h3 className="font-display font-bold text-xs uppercase tracking-wider text-[#F8FAFC]">
          {t.videoSettings}
        </h3>
        <span className="text-[10px] font-mono-num text-[#C8FF00] bg-[#C8FF00]/10 px-2 py-0.5 rounded-full border border-[#C8FF00]/25">
          60 FPS
        </span>
      </div>

      <div className="flex-1 overflow-y-auto p-3.5 space-y-3">
        {/* Aspect Ratio Selector */}
        <div>
          <label className="block text-[11px] font-medium text-[#94A3B8] mb-2">
            {t.aspectRatio}
          </label>
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => setAspectRatio("9:16")}
              className={`flex flex-col items-center justify-center p-3 rounded-xl border transition-all ${
                aspectRatio === "9:16"
                  ? "bg-[#C8FF00]/[0.1] border-[#C8FF00]/70 shadow-[0_0_20px_rgba(200,255,0,0.14)]"
                  : "bg-[#0B1220]/60 border-white/[0.08] hover:border-white/20"
              }`}
            >
              <div
                className={`w-7 h-11 rounded border-2 flex items-center justify-center mb-2 ${
                  aspectRatio === "9:16"
                    ? "border-[#C8FF00] bg-[#C8FF00]/10"
                    : "border-white/25 bg-white/5"
                }`}
              >
                <Smartphone
                  className={`w-3.5 h-3.5 ${
                    aspectRatio === "9:16" ? "text-[#C8FF00]" : "text-[#94A3B8]"
                  }`}
                />
              </div>
              <span className="text-[11px] font-display font-bold text-[#F8FAFC]">
                9:16 Reels
              </span>
              <span className="text-[9px] font-mono-num text-[#94A3B8]">
                {quality === "1080p" ? "1080×1920" : "720×1280"}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setAspectRatio("16:9")}
              className={`flex flex-col items-center justify-center p-3 rounded-xl border transition-all ${
                aspectRatio === "16:9"
                  ? "bg-[#C8FF00]/[0.1] border-[#C8FF00]/70 shadow-[0_0_20px_rgba(200,255,0,0.14)]"
                  : "bg-[#0B1220]/60 border-white/[0.08] hover:border-white/20"
              }`}
            >
              <div
                className={`w-12 h-7 rounded border-2 flex items-center justify-center my-2 ${
                  aspectRatio === "16:9"
                    ? "border-[#C8FF00] bg-[#C8FF00]/10"
                    : "border-white/25 bg-white/5"
                }`}
              >
                <Monitor
                  className={`w-3.5 h-3.5 ${
                    aspectRatio === "16:9" ? "text-[#C8FF00]" : "text-[#94A3B8]"
                  }`}
                />
              </div>
              <span className="text-[11px] font-display font-bold text-[#F8FAFC]">
                16:9 Wide
              </span>
              <span className="text-[9px] font-mono-num text-[#94A3B8]">
                {quality === "1080p" ? "1920×1080" : "1280×720"}
              </span>
            </button>
          </div>
        </div>

        {/* Map Style Visual Card */}
        <div>
          <label className="block text-[11px] font-medium text-[#94A3B8] mb-2">
            Map Style
          </label>
          <div className="rounded-xl p-2.5 bg-[#070B14]/75 border border-white/[0.08] space-y-2">
            {/* Pitch wireframe graphic */}
            <svg
              viewBox="0 0 240 54"
              className="w-full h-11 rounded-lg bg-[#070B14] border border-white/[0.06]"
            >
              <line x1="120" y1="4" x2="120" y2="50" stroke="rgba(200,255,0,0.22)" strokeWidth="1" />
              <circle cx="120" cy="27" r="14" stroke="rgba(200,255,0,0.28)" strokeWidth="1" fill="none" />
              <rect x="6" y="4" width="228" height="46" rx="2" stroke="rgba(200,255,0,0.2)" strokeWidth="1" fill="none" />
              <path
                d="M36 42 Q 110 4, 204 18"
                stroke="#C8FF00"
                strokeWidth="2"
                fill="none"
                strokeLinecap="round"
              />
              <circle cx="36" cy="42" r="3" fill="#00E5FF" />
              <circle cx="204" cy="18" r="3.5" fill="#C8FF00" />
            </svg>

            <div className="grid grid-cols-3 gap-1">
              {MAP_STYLES.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setMapStyle(s.id)}
                  className={`px-2 py-1.5 rounded-lg text-[10px] font-medium transition-colors text-center ${
                    mapStyle === s.id
                      ? "bg-[#C8FF00]/15 text-[#C8FF00] border border-[#C8FF00]/45"
                      : "bg-white/[0.03] text-[#94A3B8] border border-transparent hover:text-[#F8FAFC]"
                  }`}
                >
                  {s.label.split(" ")[0]}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Resolution Quality & Camera Pitch */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] text-[#94A3B8]">Export Resolution</span>
            <div className="inline-flex rounded-lg bg-[#070B14]/80 p-0.5 border border-white/10">
              {(["720p", "1080p"] as const).map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => setQuality(q)}
                  className={`px-2.5 py-1 rounded-md text-[10px] font-mono-num font-bold transition-colors ${
                    quality === q
                      ? "bg-[#C8FF00] text-[#070B14]"
                      : "text-[#94A3B8] hover:text-[#F8FAFC]"
                  }`}
                >
                  {q}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between text-[11px] mb-1">
              <span className="text-[#94A3B8]">3D Camera Tilt (Pitch)</span>
              <span className="font-mono-num text-[#F8FAFC]">{cameraPitch}°</span>
            </div>
            <input
              type="range"
              min={0}
              max={60}
              step={5}
              value={cameraPitch}
              onChange={(e) => setCameraPitch(Number(e.target.value))}
              className="w-full accent-[#C8FF00] h-1.5 bg-white/10 rounded-lg cursor-pointer"
            />
          </div>

          {/* Toggles */}
          <div className="space-y-2 pt-1">
            <label className="flex items-center justify-between text-[11px] text-[#F8FAFC] cursor-pointer">
              <span>Show Safe-Frame Crop Guide</span>
              <input
                type="checkbox"
                checked={showSafeFrame}
                onChange={(e) => setShowSafeFrame(e.target.checked)}
                className="accent-[#C8FF00] w-3.5 h-3.5 rounded cursor-pointer"
              />
            </label>
            <label className="flex items-center justify-between text-[11px] text-[#F8FAFC] cursor-pointer">
              <span>Show Fee Badges (€50M+ Amber)</span>
              <input
                type="checkbox"
                checked={showFeeBadges}
                onChange={(e) => setShowFeeBadges(e.target.checked)}
                className="accent-[#C8FF00] w-3.5 h-3.5 rounded cursor-pointer"
              />
            </label>
            <label className="flex items-center justify-between text-[11px] text-[#F8FAFC] cursor-pointer">
              <span>{t.broadcastAudio}</span>
              <input
                type="checkbox"
                checked={enableExportAudio}
                onChange={(e) => setEnableExportAudio(e.target.checked)}
                className="accent-[#C8FF00] w-3.5 h-3.5 rounded cursor-pointer"
              />
            </label>
            <div className="flex items-center justify-between text-[11px] text-[#94A3B8]">
              <span>Watermark (pitcharc.io)</span>
              <span className="text-[10px] font-mono-num px-1.5 py-0.5 rounded bg-white/5 border border-white/10">
                Free Plan • 40%
              </span>
            </div>
          </div>

          {/* Broadcast Accent Theme */}
          <div className="pt-2 border-t border-white/[0.08]">
            <label className="block text-[11px] font-medium text-[#94A3B8] mb-1.5">
              {t.accentTheme}
            </label>
            <div className="grid grid-cols-4 gap-1.5">
              {[
                { color: "#C8FF00", label: "Volt" },
                { color: "#FFB020", label: "Gold" },
                { color: "#00E5FF", label: "Cyan" },
                { color: "#FF3B5C", label: "Derby" },
              ].map((theme) => (
                <button
                  key={theme.color}
                  type="button"
                  onClick={() => setExportAccentColor(theme.color)}
                  className={`flex items-center justify-center gap-1.5 py-1.5 rounded-lg border text-[10px] font-mono-num transition-all ${
                    exportAccentColor === theme.color
                      ? "bg-white/10 border-white/40 text-[#F8FAFC]"
                      : "bg-[#070B14]/60 border-white/[0.08] text-[#94A3B8] hover:border-white/20"
                  }`}
                >
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: theme.color }}
                  />
                  <span>{theme.label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Story Hook / Headline Banner */}
          <div className="pt-2 border-t border-white/[0.08]">
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-[11px] font-medium text-[#94A3B8]">
                {t.storyHookLabel}
              </label>
              {storyHook && (
                <button
                  type="button"
                  onClick={() => setStoryHook("")}
                  className="text-[10px] text-[#94A3B8] hover:text-[#F8FAFC]"
                >
                  Clear
                </button>
              )}
            </div>
            <input
              type="text"
              maxLength={48}
              value={storyHook}
              onChange={(e) => setStoryHook(e.target.value)}
              placeholder="e.g. HOW OSIMHEN CONQUERED EUROPE"
              className="w-full px-2.5 py-1.5 rounded-lg bg-[#070B14] border border-white/10 text-[11px] text-[#F8FAFC] placeholder:text-[#94A3B8]/50 outline-none focus:border-[#C8FF00]"
            />
            <div className="flex flex-wrap gap-1.5 mt-1.5">
              {[
                `${journey.fullName.split(" ").slice(-1)[0]} Career Arc`,
                `${formatFeeEur(journey.totalFeesEur)} Transfer Trail`,
                "Road to Glory",
              ].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setStoryHook(preset)}
                  className="px-2 py-0.5 rounded-md bg-white/[0.05] hover:bg-[#C8FF00]/15 border border-white/10 hover:border-[#C8FF00]/40 text-[9px] text-[#94A3B8] hover:text-[#C8FF00] transition-colors"
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Ready-to-Post Reels/TikTok Caption */}
        <div className="pt-2 border-t border-white/[0.08]">
          <div className="flex items-center justify-between mb-1.5">
            <span className="inline-flex items-center gap-1 text-[10px] font-display font-bold uppercase tracking-wider text-[#00E5FF]">
              <Sparkles className="w-3 h-3" />
              Social Caption & Tags
            </span>
            <button
              type="button"
              onClick={handleCopyCaption}
              className="inline-flex items-center gap-1 text-[10px] text-[#94A3B8] hover:text-[#C8FF00] transition-colors"
            >
              {copiedCaption ? (
                <>
                  <Check className="w-3 h-3 text-[#C8FF00]" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="w-3 h-3" />
                  Copy
                </>
              )}
            </button>
          </div>
          <p className="text-[10px] leading-relaxed text-[#94A3B8] bg-[#070B14]/70 border border-white/[0.06] rounded-lg p-2 pb-2.5 select-all">
            {generatedCaption}
          </p>
        </div>
      </div>

      {/* Export Action Footer */}
      <div className="p-3.5 border-t border-white/[0.08] bg-[#070B14]/60 space-y-2">
        {isExporting && (
          <div className="space-y-1">
            <div className="flex items-center justify-between text-[10px] font-mono-num">
              <span className="text-[#00E5FF] truncate">{exportStatusText}</span>
              <span className="text-[#C8FF00]">{Math.round(exportProgress)}%</span>
            </div>
            <div className="w-full h-1.5 bg-white/10 rounded-full overflow-hidden">
              <div
                className="h-full bg-[#C8FF00] transition-all duration-150"
                style={{ width: `${exportProgress}%` }}
              />
            </div>
          </div>
        )}

        <button
          type="button"
          onClick={onExportClick}
          disabled={isExporting}
          className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-[#C8FF00] hover:bg-[#d8ff45] text-[#070B14] font-display font-bold text-xs tracking-wide transition-all shadow-[0_0_24px_rgba(200,255,0,0.3)] disabled:opacity-60"
        >
          {isExporting ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              Recording Composite Video...
            </>
          ) : (
            <>
              <Download className="w-4 h-4" />
              {t.generateVideo}
            </>
          )}
        </button>

        {onSnapshotClick && (
          <button
            type="button"
            onClick={onSnapshotClick}
            disabled={isExporting}
            className="w-full flex items-center justify-center gap-2 py-2 px-4 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/15 text-[#F8FAFC] font-display font-semibold text-[11px] tracking-wide transition-all disabled:opacity-50"
          >
            <ImageIcon className="w-3.5 h-3.5 text-[#00E5FF]" />
            {t.downloadPoster}
          </button>
        )}

        <div className="flex items-center justify-center gap-1.5 text-[10px] text-[#94A3B8]">
          <Film className="w-3 h-3 text-[#00E5FF]" />
          <span>100% Browser-side • Zero server queue</span>
        </div>
      </div>
    </aside>
  );
}
