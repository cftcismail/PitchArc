"use client";

import React, { useMemo } from "react";
import { Compass, Pause, Play, RotateCcw } from "lucide-react";
import { useStudioStore } from "@/store/useStudioStore";
import { getJourneyDurationSeconds } from "@/lib/geo/arcBuilder";
import { formatDistanceKm, formatTimeSeconds } from "@/lib/geo/formatters";

const SPEEDS: Array<0.5 | 1 | 1.5 | 2> = [0.5, 1, 1.5, 2];

export function PlaybackBar() {
  const journey = useStudioStore((s) => s.journey);
  const isPlaying = useStudioStore((s) => s.isPlaying);
  const togglePlay = useStudioStore((s) => s.togglePlay);
  const progress = useStudioStore((s) => s.progress);
  const setProgress = useStudioStore((s) => s.setProgress);
  const setIsPlaying = useStudioStore((s) => s.setIsPlaying);
  const speed = useStudioStore((s) => s.speed);
  const setSpeed = useStudioStore((s) => s.setSpeed);
  const followCamera = useStudioStore((s) => s.followCamera);
  const setFollowCamera = useStudioStore((s) => s.setFollowCamera);
  const isExporting = useStudioStore((s) => s.isExporting);

  const totalSeconds = getJourneyDurationSeconds(journey.transfers.length);
  const currentSeconds = progress * totalSeconds;

  // Timeline milestone nodes (origin + each transfer destination)
  const timelineStops = useMemo(() => {
    if (journey.transfers.length === 0) return [];
    const stops: Array<{ label: string; pct: number; timeSec: number }> = [
      {
        label: journey.transfers[0].fromClub.city,
        pct: 0,
        timeSec: 0,
      },
    ];
    journey.transfers.forEach((t, idx) => {
      const pct = (idx + 1) / journey.transfers.length;
      stops.push({
        label: t.toClub.city,
        pct,
        timeSec: pct * totalSeconds,
      });
    });
    return stops;
  }, [journey.transfers, totalSeconds]);

  const cycleSpeed = () => {
    const idx = SPEEDS.indexOf(speed);
    setSpeed(SPEEDS[(idx + 1) % SPEEDS.length]);
  };

  return (
    <div className="flex flex-col items-center gap-2 w-full">
      {/* Floating Playback Controller */}
      <div className="glass-panel-strong rounded-2xl px-4 py-2.5 w-full max-w-3xl shadow-[0_12px_40px_rgba(0,0,0,0.6)] pointer-events-auto">
        <div className="flex items-center gap-3.5">
          {/* Play / Pause Button */}
          <button
            type="button"
            onClick={togglePlay}
            disabled={isExporting}
            aria-label={isPlaying ? "Pause animation" : "Play animation"}
            className="w-9 h-9 rounded-full bg-[#C8FF00] hover:bg-[#d6ff3d] text-[#070B14] flex items-center justify-center shrink-0 transition-transform active:scale-95 shadow-[0_0_18px_rgba(200,255,0,0.35)] disabled:opacity-50"
          >
            {isPlaying ? (
              <Pause className="w-4 h-4 fill-current" />
            ) : (
              <Play className="w-4 h-4 fill-current ml-0.5" />
            )}
          </button>

          {/* Restart */}
          <button
            type="button"
            onClick={() => {
              setProgress(0);
              setIsPlaying(true);
            }}
            disabled={isExporting}
            title="Restart journey"
            className="p-1.5 rounded-lg text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-white/10 transition-colors disabled:opacity-50"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>

          {/* Timecode */}
          <div className="font-mono-num text-xs text-[#F8FAFC] whitespace-nowrap min-w-[74px]">
            <span>{formatTimeSeconds(currentSeconds)}</span>
            <span className="text-[#94A3B8]"> / {formatTimeSeconds(totalSeconds)}</span>
          </div>

          {/* Interactive Timeline Scrubber with City Nodes */}
          <div className="relative flex-1 mx-4 pt-1 pb-4">
            {/* Base Track */}
            <div className="relative h-1.5 rounded-full bg-white/15">
              {/* Filled Track */}
              <div
                className="absolute inset-y-0 left-0 rounded-full bg-gradient-to-r from-[#00E5FF] via-[#C8FF00] to-[#C8FF00]"
                style={{ width: `${progress * 100}%` }}
              />
              {/* Node Dots */}
              {timelineStops.map((stop, idx) => {
                const reached = progress >= stop.pct - 0.01;
                return (
                  <button
                    key={`${stop.label}-${idx}`}
                    type="button"
                    onClick={() => {
                      setIsPlaying(false);
                      setProgress(stop.pct);
                    }}
                    style={{ left: `${stop.pct * 100}%` }}
                    className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 group"
                    title={`${stop.label} (${formatTimeSeconds(stop.timeSec)})`}
                  >
                    <span
                      className={`block w-2.5 h-2.5 rounded-full border transition-transform group-hover:scale-125 ${
                        reached
                          ? "bg-[#C8FF00] border-[#070B14] shadow-[0_0_8px_rgba(200,255,0,0.8)]"
                          : "bg-[#111827] border-white/40"
                      }`}
                    />
                  </button>
                );
              })}
            </div>

            {/* Range Input Overlay */}
            <input
              type="range"
              min={0}
              max={1}
              step={0.001}
              value={progress}
              disabled={isExporting}
              onChange={(e) => {
                setIsPlaying(false);
                setProgress(Number(e.target.value));
              }}
              aria-label="Timeline scrubber"
              className="absolute inset-x-0 top-0 h-4 w-full opacity-0 cursor-pointer"
            />

            {/* City Labels Under Track */}
            <div className="relative h-4 mt-1.5 hidden sm:block">
              {timelineStops.map((stop, idx) => {
                if (timelineStops.length > 7 && idx > 0 && idx < timelineStops.length - 1 && idx % 2 === 1) {
                  return null;
                }
                return (
                  <span
                    key={`lbl-${stop.label}-${idx}`}
                    style={{ left: `${stop.pct * 100}%` }}
                    className="absolute -translate-x-1/2 text-[9px] text-[#94A3B8] whitespace-nowrap truncate max-w-[68px]"
                  >
                    {stop.label}
                  </span>
                );
              })}
            </div>
          </div>

          {/* Speed Control */}
          <button
            type="button"
            onClick={cycleSpeed}
            title="Playback speed"
            className="px-2 py-1 rounded-lg bg-white/[0.06] hover:bg-white/12 border border-white/10 font-mono-num text-[11px] font-bold text-[#F8FAFC] min-w-[42px] transition-colors"
          >
            {speed}x
          </button>

          {/* Camera Follow Toggle */}
          <button
            type="button"
            onClick={() => setFollowCamera(!followCamera)}
            title={followCamera ? "Camera tracking enabled" : "Free camera mode"}
            className={`p-1.5 rounded-lg border transition-colors ${
              followCamera
                ? "bg-[#00E5FF]/15 border-[#00E5FF]/40 text-[#00E5FF]"
                : "bg-white/5 border-white/10 text-[#94A3B8]"
            }`}
          >
            <Compass className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Slim Broadcast Technical Status Bar */}
      <div className="hidden md:flex items-center gap-3 px-4 py-1 rounded-full bg-[#070B14]/80 border border-white/[0.07] text-[10px] font-mono-num text-[#94A3B8]">
        <span>
          Dataset:{" "}
          <strong className="text-[#F8FAFC]">
            {journey.source === "database" ? "Supabase Cache" : "PitchArc Verified"}
          </strong>
        </span>
        <span className="text-white/20">•</span>
        <span>{journey.transfers.length} Transfers</span>
        <span className="text-white/20">•</span>
        <span className="text-[#00E5FF]">{formatDistanceKm(journey.totalDistanceKm)}</span>
        <span className="text-white/20">•</span>
        <span>Canvas: WebGL2 (MapLibre)</span>
        <span className="text-white/20">•</span>
        <span className="text-[#C8FF00]">60 FPS Ready</span>
        <span className="text-white/20 hidden xl:inline">•</span>
        <span className="hidden xl:inline text-[#94A3B8]">
          Keys: <strong className="text-[#F8FAFC]">Space</strong> Play/Pause •{" "}
          <strong className="text-[#F8FAFC]">←/→</strong> Leg •{" "}
          <strong className="text-[#F8FAFC]">R</strong> Restart
        </span>
      </div>
    </div>
  );
}
