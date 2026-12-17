"use client";

import React, { Suspense, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { useSearchParams } from "next/navigation";
import {
  AlertCircle,
  ArrowRightLeft,
  Building2,
  List,
  MapPin,
  RotateCcw,
  SlidersHorizontal,
  Users,
  Video,
  X,
} from "lucide-react";
import type { MapCanvasHandle } from "@/components/map/MapCanvas";
import { ClubCrest } from "@/components/brand/MediaBadges";
import { MilestoneCard } from "@/components/map/MilestoneCard";
import { AchievementPopup } from "@/components/map/AchievementPopup";
import { PlayerDossierOverlay } from "@/components/map/PlayerDossierOverlay";
import { StudioHeader } from "@/components/studio/StudioHeader";
import { PlayerTimelinePanel } from "@/components/studio/PlayerTimelinePanel";
import { PlaybackBar } from "@/components/studio/PlaybackBar";
import { ClubShowcaseDrawer } from "@/components/studio/ClubShowcaseDrawer";
import { ComparePlayersModal } from "@/components/studio/ComparePlayersModal";
import { AddMilestoneModal, EditCoordsModal, EditLegModal } from "@/components/studio/Modals";
import { buildJourneyArcs, sampleJourneyAtProgress } from "@/lib/geo/arcBuilder";
import { getTranslations } from "@/lib/i18n/translations";
import { useStudioStore } from "@/store/useStudioStore";
import type { ClubNode, TransferLeg } from "@/types/studio";

// Lazy-loaded heavy modules for optimal First Load JS & Core Web Vitals
const MapCanvas = dynamic(
  () => import("@/components/map/MapCanvas").then((m) => m.MapCanvas),
  {
    ssr: false,
    loading: () => (
      <div className="w-full h-full bg-[#050914] flex items-center justify-center text-xs font-mono-num text-[#94A3B8]">
        Initializing 3D Night Globe...
      </div>
    ),
  }
);

const ExportPanel = dynamic(
  () => import("@/components/studio/ExportPanel").then((m) => m.ExportPanel),
  { ssr: false }
);

const TransferDirectoryView = dynamic(
  () =>
    import("@/components/studio/TransferDirectoryView").then(
      (m) => m.TransferDirectoryView
    ),
  { ssr: false }
);

function StudioContent() {
  const searchParams = useSearchParams();
  const canvasHandleRef = useRef<MapCanvasHandle | null>(null);

  const journey = useStudioStore((s) => s.journey);
  const activeClubHub = useStudioStore((s) => s.activeClubHub);
  const isPlaying = useStudioStore((s) => s.isPlaying);
  const progress = useStudioStore((s) => s.progress);
  const mode = useStudioStore((s) => s.mode);
  const setMode = useStudioStore((s) => s.setMode);
  const aspectRatio = useStudioStore((s) => s.aspectRatio);
  const quality = useStudioStore((s) => s.quality);
  const speed = useStudioStore((s) => s.speed);
  const showWatermark = useStudioStore((s) => s.showWatermark);
  const showFeeBadges = useStudioStore((s) => s.showFeeBadges);
  const showSafeFrame = useStudioStore((s) => s.showSafeFrame);
  const storyHook = useStudioStore((s) => s.storyHook);
  const enableExportAudio = useStudioStore((s) => s.enableExportAudio);
  const exportAccentColor = useStudioStore((s) => s.exportAccentColor);
  const language = useStudioStore((s) => s.language);
  const t = getTranslations(language);
  const showDossier = useStudioStore((s) => s.showDossier);
  const error = useStudioStore((s) => s.error);
  const clearError = useStudioStore((s) => s.clearError);
  const loadPlayerJourney = useStudioStore((s) => s.loadPlayerJourney);
  const loadClubHub = useStudioStore((s) => s.loadClubHub);
  const setProgress = useStudioStore((s) => s.setProgress);
  const setIsPlaying = useStudioStore((s) => s.setIsPlaying);
  const setShowDossier = useStudioStore((s) => s.setShowDossier);
  const setExportState = useStudioStore((s) => s.setExportState);

  const [editingClub, setEditingClub] = useState<ClubNode | null>(null);
  const [editingLeg, setEditingLeg] = useState<TransferLeg | null>(null);
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [clubShowcaseOpen, setClubShowcaseOpen] = useState(false);
  const [compareOpen, setCompareOpen] = useState(false);
  const [compareOpponentSlug, setCompareOpponentSlug] = useState<string | null>(null);
  const [mobileDrawer, setMobileDrawer] = useState<"none" | "timeline" | "export">("none");

  // Smart URL Sync: Keep address bar in sync with active player/club/directory without page reload
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (mode === "transfer-directory") {
      window.history.replaceState(null, "", "/studio?mode=directory");
    } else if (activeClubHub?.club) {
      const slug = activeClubHub.club.slug || activeClubHub.club.id;
      window.history.replaceState(null, "", `/studio?club=${encodeURIComponent(slug)}`);
    } else if (journey?.slug) {
      window.history.replaceState(null, "", `/studio?player=${encodeURIComponent(journey.slug)}`);
    }
  }, [mode, activeClubHub?.club, journey?.slug]);

  // Power-user keyboard shortcuts (Space = Play/Pause, Arrows = Next/Prev Leg, G = Globe, E = Editor, D = Dossier)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      const state = useStudioStore.getState();
      if (e.code === "Space") {
        e.preventDefault();
        state.togglePlay();
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        const total = state.journey.transfers.length;
        if (total > 0) {
          const curIdx = Math.min(total - 1, Math.floor(state.progress * total));
          state.jumpToLeg(Math.min(total - 1, curIdx + 1));
        }
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        const total = state.journey.transfers.length;
        if (total > 0) {
          const curIdx = Math.min(total - 1, Math.floor(state.progress * total));
          state.jumpToLeg(Math.max(0, curIdx - 1));
        }
      } else if (e.key.toLowerCase() === "g") {
        state.setMapStyle(state.mapStyle === "globe-3d" ? "stadium-dark" : "globe-3d");
      } else if (e.key.toLowerCase() === "e") {
        state.setMode(state.mode === "video-editor" ? "explorer" : "video-editor");
      } else if (e.key.toLowerCase() === "d" && !state.activeClubHub) {
        state.setShowDossier(!state.showDossier);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  // Sync URL query params (?player=, ?club=, ?mode=directory) or hydrate default player from Supabase
  const initializedRef = useRef(false);
  useEffect(() => {
    const modeParam = searchParams.get("mode");
    const clubParam = searchParams.get("club");
    const playerParam = searchParams.get("player");
    const compareParam = searchParams.get("compare");

    if (modeParam === "directory") {
      setMode("transfer-directory");
      initializedRef.current = true;
    } else if (clubParam) {
      void loadClubHub(clubParam);
      initializedRef.current = true;
    } else if (playerParam) {
      void loadPlayerJourney(playerParam);
      if (compareParam) {
        Promise.resolve().then(() => {
          setCompareOpponentSlug(compareParam);
          setCompareOpen(true);
        });
      }
      initializedRef.current = true;
    } else if (!initializedRef.current) {
      initializedRef.current = true;
      void loadPlayerJourney("erling-haaland");
    }
  }, [searchParams, loadPlayerJourney, loadClubHub, setMode]);

  const arcs = useMemo(() => buildJourneyArcs(journey.transfers), [journey.transfers]);
  const sample = useMemo(
    () => sampleJourneyAtProgress(arcs, progress),
    [arcs, progress]
  );

  const handlePreviewAnimation = () => {
    setShowDossier(false);
    setProgress(0);
    setIsPlaying(true);
  };

  // Creator keyboard shortcuts: Space (Play/Pause), Left/Right (Step legs), R (Restart), D (Dossier)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }
      if (editingClub || editingLeg || addModalOpen || clubShowcaseOpen || compareOpen) return;
      const state = useStudioStore.getState();
      if (state.isExporting || state.mode === "transfer-directory") return;

      if (e.code === "Space") {
        e.preventDefault();
        if (state.showDossier) {
          state.startJourneyFromDossier();
        } else {
          state.togglePlay();
        }
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        const count = state.journey.transfers.length;
        if (count > 0) {
          const currentIdx = Math.min(
            count - 1,
            Math.floor(state.progress * count)
          );
          const nextIdx = Math.min(count - 1, currentIdx + 1);
          state.jumpToLeg(nextIdx);
        }
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        const count = state.journey.transfers.length;
        if (count > 0) {
          const currentIdx = Math.min(
            count - 1,
            Math.floor(state.progress * count)
          );
          const prevIdx = Math.max(0, currentIdx - 1);
          state.jumpToLeg(prevIdx);
        }
      } else if (e.key.toLowerCase() === "r" && !e.metaKey && !e.ctrlKey) {
        e.preventDefault();
        state.setShowDossier(false);
        state.setProgress(0);
        state.setIsPlaying(true);
      } else if (e.key.toLowerCase() === "d" && !e.metaKey && !e.ctrlKey) {
        e.preventDefault();
        state.setIsPlaying(false);
        state.setShowDossier(!state.showDossier);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [editingClub, editingLeg, addModalOpen, clubShowcaseOpen, compareOpen]);

  const handleSnapshotPoster = async () => {
    const handle = canvasHandleRef.current;
    const mapCanvas = handle?.getWebGLCanvas();
    if (!handle || !mapCanvas) return;

    try {
      const map = handle.getMapInstance();
      const container = map?.getContainer();
      const { captureJourneySnapshot } = await import("@/lib/video/recorder");
      await captureJourneySnapshot({
        mapCanvas,
        journey,
        progress: progress > 0.01 ? progress : 1,
        aspectRatio,
        quality,
        showWatermark,
        showFeeBadges,
        storyHook,
        accentColor: exportAccentColor,
        projectLngLat: map
          ? (lng, lat) => {
              const p = map.project([lng, lat]);
              return { x: p.x, y: p.y };
            }
          : undefined,
        mapViewportWidth: container?.clientWidth,
        mapViewportHeight: container?.clientHeight,
      });
    } catch (err) {
      useStudioStore.setState({
        error: err instanceof Error ? err.message : "PNG poster export failed.",
      });
    }
  };

  const handleExportVideo = async () => {
    const handle = canvasHandleRef.current;
    const mapCanvas = handle?.getWebGLCanvas();
    if (!handle || !mapCanvas) {
      return;
    }

    setShowDossier(false);
    setIsPlaying(false);
    setExportState(true, 0, "Preparing studio canvas...");

    try {
      const map = handle.getMapInstance();
      const container = map?.getContainer();
      const { recordJourneyVideo } = await import("@/lib/video/recorder");
      await recordJourneyVideo({
        mapCanvas,
        journey,
        aspectRatio,
        quality,
        showWatermark,
        showFeeBadges,
        storyHook,
        accentColor: exportAccentColor,
        playbackSpeed: speed,
        enableAudio: enableExportAudio,
        projectLngLat: map
          ? (lng, lat) => {
              const p = map.project([lng, lat]);
              return { x: p.x, y: p.y };
            }
          : undefined,
        mapViewportWidth: container?.clientWidth,
        mapViewportHeight: container?.clientHeight,
        syncMapToProgress: (p) => {
          setProgress(p);
          handle.forceSyncProgress(p);
        },
        onProgress: (pct, text) => {
          setExportState(true, pct, text);
        },
      });
    } catch (err) {
      useStudioStore.setState({
        error: err instanceof Error ? err.message : "Video export failed.",
      });
    } finally {
      setTimeout(() => {
        setExportState(false, 0, "");
      }, 900);
    }
  };

  return (
    <div className="flex flex-col h-screen w-screen overflow-hidden bg-[#070B14] text-[#F8FAFC]">
      {/* Top Header & Sub-Toolbar */}
      <StudioHeader
        onExportClick={handleExportVideo}
        onPreviewClick={handlePreviewAnimation}
        onCompareClick={() => setCompareOpen(true)}
      />

      {/* Full-Bleed 3D Globe / Map Viewport + Floating Glassmorphism Panels */}
      <main className="relative flex-1 overflow-hidden">
        <div className="absolute inset-0 z-0 isolate">
          <MapCanvas canvasHandleRef={canvasHandleRef} />
        </div>

        {/* Safe-Frame Export Crop Guide — ONLY visible inside Video Editor Mode */}
        {mode === "video-editor" && showSafeFrame && !showDossier && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center z-10">
            <div
              style={{ borderColor: `${exportAccentColor}75` }}
              className={`relative border border-dashed rounded-xl transition-all duration-300 shadow-[0_0_0_9999px_rgba(7,11,20,0.22)] ${
                aspectRatio === "9:16"
                  ? "h-[calc(100%-150px)] aspect-[9/16]"
                  : "w-[min(72vw,960px)] aspect-[16/9]"
              }`}
            >
              {storyHook.trim().length > 0 && (
                <div
                  style={{
                    borderColor: exportAccentColor,
                    color: exportAccentColor,
                  }}
                  className="absolute top-6 left-4 max-w-[70%] truncate px-2.5 py-1 rounded-md bg-[#111827]/90 border font-display font-bold text-[10px] uppercase tracking-wider select-none"
                >
                  {storyHook.trim()}
                </div>
              )}
              {showWatermark && (
                <div className="absolute top-6 right-5 font-display font-bold text-xs tracking-tight text-[#F8FAFC]/40 select-none">
                  pitcharc.io
                </div>
              )}
              <div
                style={{
                  borderColor: `${exportAccentColor}50`,
                  color: exportAccentColor,
                }}
                className="absolute bottom-2.5 left-3 px-2 py-0.5 rounded bg-[#070B14]/80 border text-[9px] font-mono-num"
              >
                {aspectRatio} • {quality} EXPORT FRAME
              </div>
            </div>
          </div>
        )}

        {/* Red Card Error Toast */}
        {error && (
          <div className="absolute top-4 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2.5 px-4 py-2.5 rounded-xl bg-[#EF4444]/15 border border-[#EF4444]/50 backdrop-blur-md text-xs text-[#F8FAFC] shadow-xl">
            <AlertCircle className="w-4 h-4 text-[#EF4444] shrink-0" />
            <span>{error}</span>
            <button
              type="button"
              onClick={clearError}
              className="text-[#94A3B8] hover:text-[#F8FAFC]"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Left Floating Panel: Player Timeline OR Club Transfer Hub & Full Squad */}
        {!showDossier && (
          <div className="hidden md:block absolute top-4 left-4 z-20">
            <PlayerTimelinePanel
              activeLegIndex={sample?.activeLegIndex ?? 0}
              onEditClubCoords={(club) => setEditingClub(club)}
              onEditTransferLeg={(leg) => setEditingLeg(leg)}
              onOpenAddMilestone={() => setAddModalOpen(true)}
              onOpenClubShowcase={() => setClubShowcaseOpen(true)}
            />
          </div>
        )}

        {/* Top-Center Active Milestone Card + Kinetic Achievement Pop-Up (or Club Stadium Spotlight) */}
        {!showDossier && (
          <div className="pointer-events-none absolute top-4 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center gap-2.5">
            {sample ? (
              <>
                <MilestoneCard sample={sample} showFeeBadges={showFeeBadges} />
                <AchievementPopup sample={sample} />
                {!isPlaying && progress >= 0.96 && !activeClubHub && (
                  <div className="pointer-events-auto glass-panel-strong rounded-full px-3.5 py-1.5 flex items-center gap-2 border border-[#C8FF00]/35 shadow-[0_12px_36px_rgba(0,0,0,0.65)]">
                    <span className="text-[10px] font-mono-num uppercase tracking-wider text-[#C8FF00] font-bold">
                      {t.journeyComplete}
                    </span>
                    <span className="text-white/20">•</span>
                    <button
                      type="button"
                      onClick={handlePreviewAnimation}
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-[#F8FAFC] hover:text-[#C8FF00] transition-colors"
                    >
                      <RotateCcw className="w-3 h-3" />
                      {t.replay}
                    </button>
                    <span className="text-white/20">•</span>
                    <button
                      type="button"
                      onClick={() => setCompareOpen(true)}
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-[#00E5FF] hover:underline"
                    >
                      <ArrowRightLeft className="w-3 h-3" />
                      {t.compare}
                    </button>
                    {mode === "explorer" && (
                      <>
                        <span className="text-white/20">•</span>
                        <button
                          type="button"
                          onClick={() => setMode("video-editor")}
                          className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#C8FF00] text-[#070B14] font-display font-bold text-[10px]"
                        >
                          <Video className="w-3 h-3" />
                          {t.createVideo}
                        </button>
                      </>
                    )}
                  </div>
                )}
              </>
            ) : activeClubHub ? (
              <div className="pointer-events-auto glass-panel-strong rounded-2xl px-4 py-3.5 flex items-center gap-3.5 shadow-[0_18px_50px_rgba(0,0,0,0.7)] border border-[#00E5FF]/40 max-w-md">
                <ClubCrest
                  name={activeClubHub.club.name}
                  shortCode={activeClubHub.club.shortCode}
                  primaryColor={activeClubHub.club.primaryColor}
                  logoUrl={activeClubHub.club.logoUrl}
                  size="md"
                />
                <div className="min-w-0 flex-1">
                  <div className="inline-flex items-center gap-1 text-[10px] font-mono-num uppercase text-[#00E5FF]">
                    <Building2 className="w-3 h-3" />
                    Stadium Location on 3D Globe
                  </div>
                  <div className="font-display font-bold text-sm text-[#F8FAFC] truncate">
                    {activeClubHub.club.name}
                  </div>
                  <div className="text-[11px] text-[#94A3B8] truncate inline-flex items-center gap-1">
                    <MapPin className="w-3 h-3 text-[#C8FF00]" />
                    {[activeClubHub.club.stadium, activeClubHub.club.city, activeClubHub.club.country]
                      .filter(Boolean)
                      .join(" • ")}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setClubShowcaseOpen(true)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#C8FF00] text-[#070B14] font-display font-bold text-[11px] shrink-0"
                >
                  <Users className="w-3.5 h-3.5" />
                  Squad ({activeClubHub.squad?.length ?? 0})
                </button>
              </div>
            ) : null}
          </div>
        )}

        {/* Right Floating Panel: Video & Export Settings — ONLY rendered in Video Editor Mode */}
        {mode === "video-editor" && !showDossier && (
          <div className="hidden lg:block absolute top-4 right-4 z-20">
            <ExportPanel
              onExportClick={handleExportVideo}
              onSnapshotClick={handleSnapshotPoster}
            />
          </div>
        )}

        {/* Mobile / Tablet Quick Drawer Toggles */}
        {!showDossier && mode !== "transfer-directory" && (
          <div className="flex lg:hidden items-center gap-2 absolute bottom-24 left-4 z-30">
            <button
              type="button"
              onClick={() =>
                setMobileDrawer((d) => (d === "timeline" ? "none" : "timeline"))
              }
              className="md:hidden inline-flex items-center gap-1.5 px-3 py-2 rounded-xl glass-panel-strong text-xs font-display font-bold text-[#F8FAFC] border border-white/15 shadow-lg"
            >
              <List className="w-3.5 h-3.5 text-[#C8FF00]" />
              {activeClubHub ? "Squad" : "Timeline"}
            </button>
            {mode === "video-editor" && (
              <button
                type="button"
                onClick={() =>
                  setMobileDrawer((d) => (d === "export" ? "none" : "export"))
                }
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl glass-panel-strong text-xs font-display font-bold text-[#F8FAFC] border border-white/15 shadow-lg"
              >
                <SlidersHorizontal className="w-3.5 h-3.5 text-[#00E5FF]" />
                Export Settings
              </button>
            )}
          </div>
        )}

        {/* Mobile Drawer Backdrop & Sheet */}
        {mobileDrawer !== "none" && !showDossier && (
          <div className="lg:hidden fixed inset-0 z-40 bg-black/65 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="relative">
              <button
                type="button"
                onClick={() => setMobileDrawer("none")}
                className="absolute -top-3 -right-3 z-50 p-1.5 rounded-full bg-[#111827] border border-white/20 text-[#F8FAFC]"
                aria-label="Close drawer"
              >
                <X className="w-4 h-4" />
              </button>
              {mobileDrawer === "timeline" ? (
                <PlayerTimelinePanel
                  activeLegIndex={sample?.activeLegIndex ?? 0}
                  onEditClubCoords={(club) => {
                    setMobileDrawer("none");
                    setEditingClub(club);
                  }}
                  onEditTransferLeg={(leg) => {
                    setMobileDrawer("none");
                    setEditingLeg(leg);
                  }}
                  onOpenAddMilestone={() => {
                    setMobileDrawer("none");
                    setAddModalOpen(true);
                  }}
                  onOpenClubShowcase={() => {
                    setMobileDrawer("none");
                    setClubShowcaseOpen(true);
                  }}
                />
              ) : (
                <ExportPanel
                  onExportClick={() => {
                    setMobileDrawer("none");
                    void handleExportVideo();
                  }}
                  onSnapshotClick={() => {
                    setMobileDrawer("none");
                    void handleSnapshotPoster();
                  }}
                />
              )}
            </div>
          </div>
        )}

        {/* Bottom Floating Playback Bar */}
        {!showDossier && (
          <div className="pointer-events-none absolute bottom-3 inset-x-4 z-20 flex justify-center">
            <PlaybackBar />
          </div>
        )}

        {/* Stage 1 Reveal: Broadcast Player Dossier Intro Overlay */}
        <PlayerDossierOverlay />

        {/* Global Directory Overlay */}
        {mode === "transfer-directory" && <TransferDirectoryView />}
      </main>

      {/* Modals & Club Showcase */}
      <ClubShowcaseDrawer
        open={clubShowcaseOpen}
        onClose={() => setClubShowcaseOpen(false)}
        onEditCoords={(club) => setEditingClub(club)}
      />
      <EditCoordsModal club={editingClub} onClose={() => setEditingClub(null)} />
      <EditLegModal
        leg={editingLeg}
        canDelete={journey.transfers.length > 1}
        onClose={() => setEditingLeg(null)}
      />
      <AddMilestoneModal open={addModalOpen} onClose={() => setAddModalOpen(false)} />
      <ComparePlayersModal
        open={compareOpen}
        initialOpponentSlug={compareOpponentSlug}
        onClose={() => {
          setCompareOpen(false);
          setCompareOpponentSlug(null);
        }}
      />
    </div>
  );
}

export function StudioClient() {
  return (
    <Suspense
      fallback={
        <div className="h-screen w-screen bg-[#070B14] flex items-center justify-center text-sm font-mono-num text-[#94A3B8]">
          Loading PitchArc...
        </div>
      }
    >
      <StudioContent />
    </Suspense>
  );
}
