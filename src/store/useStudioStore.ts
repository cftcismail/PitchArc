import { create } from "zustand";
import * as turf from "@turf/turf";
import { SEED_JOURNEYS } from "@/lib/data/seedPlayers";
import type { LanguageCode } from "@/lib/i18n/translations";
import type {
  AspectRatio,
  ClubHubData,
  ClubNode,
  ExportQuality,
  MapStyleId,
  PlayerJourney,
  TransferLeg,
} from "@/types/studio";

export type StudioMode = "explorer" | "video-editor" | "transfer-directory";

interface StudioState {
  journey: PlayerJourney;
  activeClubHub: ClubHubData | null;
  isLoadingJourney: boolean;
  error: string | null;

  // 2-Stage Reveal Flow: Dossier first -> then Animation
  showDossier: boolean;

  // Playback
  isPlaying: boolean;
  progress: number; // 0..1
  speed: 0.5 | 1 | 1.5 | 2;
  followCamera: boolean;

  // Studio & Export Settings (clean Explorer default; Video Editor opened via button)
  mode: StudioMode;
  aspectRatio: AspectRatio;
  quality: ExportQuality;
  mapStyle: MapStyleId;
  cameraPitch: number;
  showWatermark: boolean;
  showFeeBadges: boolean;
  showSafeFrame: boolean;
  storyHook: string;
  enableExportAudio: boolean;
  exportAccentColor: string;
  language: LanguageCode;

  // Export status
  isExporting: boolean;
  exportProgress: number; // 0..100
  exportStatusText: string;

  // Actions
  setJourney: (journey: PlayerJourney, openDossier?: boolean) => void;
  loadPlayerJourney: (idOrSlugOrWiki: string) => Promise<void>;
  loadClubHub: (clubIdOrSlug: string) => Promise<void>;
  clearClubHub: () => void;
  setShowDossier: (show: boolean) => void;
  startJourneyFromDossier: () => void;
  setIsPlaying: (playing: boolean) => void;
  togglePlay: () => void;
  setProgress: (progress: number) => void;
  jumpToLeg: (legIndex: number) => void;
  setSpeed: (speed: 0.5 | 1 | 1.5 | 2) => void;
  setFollowCamera: (follow: boolean) => void;
  setMode: (mode: StudioMode) => void;
  setAspectRatio: (ratio: AspectRatio) => void;
  setQuality: (quality: ExportQuality) => void;
  setMapStyle: (style: MapStyleId) => void;
  setCameraPitch: (pitch: number) => void;
  setShowWatermark: (show: boolean) => void;
  setShowFeeBadges: (show: boolean) => void;
  setShowSafeFrame: (show: boolean) => void;
  setStoryHook: (hook: string) => void;
  setEnableExportAudio: (enabled: boolean) => void;
  setExportAccentColor: (color: string) => void;
  setLanguage: (lang: LanguageCode) => void;
  setExportState: (isExporting: boolean, progress?: number, statusText?: string) => void;
  updateClubCoords: (
    clubId: string,
    latitude: number,
    longitude: number,
    city?: string,
    country?: string
  ) => void;
  addCustomMilestone: (leg: TransferLeg) => void;
  updateTransferLeg: (legId: string, patch: Partial<TransferLeg>) => void;
  removeTransferLeg: (legId: string) => void;
  clearError: () => void;
}

function recalcJourneyTotals(journey: PlayerJourney): PlayerJourney {
  const transfers = journey.transfers.map((t) => {
    const distanceKm = Math.round(
      turf.distance(
        turf.point([t.fromClub.longitude, t.fromClub.latitude]),
        turf.point([t.toClub.longitude, t.toClub.latitude]),
        { units: "kilometers" }
      )
    );
    return { ...t, distanceKm };
  });

  return {
    ...journey,
    transfers,
    totalDistanceKm: transfers.reduce((s, t) => s + t.distanceKm, 0),
    totalFeesEur: transfers.reduce((s, t) => s + (t.feeEur ?? 0), 0),
  };
}

export const useStudioStore = create<StudioState>((set, get) => ({
  journey: SEED_JOURNEYS[0],
  activeClubHub: null,
  isLoadingJourney: false,
  error: null,

  showDossier: false,

  isPlaying: false,
  progress: 0.82,
  speed: 1,
  followCamera: true,

  mode: "explorer", // Clean Explorer mode by default; Video Editor opens on button click!
  aspectRatio: "9:16",
  quality: "1080p",
  mapStyle: "globe-3d", // 3D Night Globe default!
  cameraPitch: 42,
  showWatermark: true,
  showFeeBadges: true,
  showSafeFrame: true,
  storyHook: "",
  enableExportAudio: true,
  exportAccentColor: "#C8FF00",
  language: "en",

  isExporting: false,
  exportProgress: 0,
  exportStatusText: "",

  setJourney: (journey, openDossier = true) =>
    set({
      journey,
      activeClubHub: null,
      showDossier: openDossier,
      progress: 0,
      isPlaying: !openDossier,
      error: null,
    }),

  loadPlayerJourney: async (idOrSlugOrWiki) => {
    set({ isLoadingJourney: true, error: null });
    try {
      const res = await fetch(`/api/players/${encodeURIComponent(idOrSlugOrWiki)}/journey`);
      if (!res.ok) {
        const errBody = (await res.json().catch(() => ({}))) as { error?: string; detail?: string };
        throw new Error(errBody.detail || errBody.error || "Could not load player journey.");
      }
      const data = (await res.json()) as PlayerJourney;
      set({
        journey: data,
        activeClubHub: null,
        isLoadingJourney: false,
        mode: get().mode === "transfer-directory" ? "explorer" : get().mode,
        showDossier: true, // Stage 1: Show detailed player dossier first!
        progress: 0,
        isPlaying: false,
        error: null,
      });
    } catch (err) {
      set({
        isLoadingJourney: false,
        error: err instanceof Error ? err.message : "Failed to load player data.",
      });
    }
  },

  loadClubHub: async (clubIdOrSlug) => {
    set({ isLoadingJourney: true, error: null });
    try {
      const res = await fetch(`/api/clubs/${encodeURIComponent(clubIdOrSlug)}`);
      if (!res.ok) {
        const errBody = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(errBody.error || "Could not load club transfer network.");
      }
      const hub = (await res.json()) as ClubHubData;
      const combinedTransfers = [...hub.incoming, ...hub.outgoing].sort(
        (a, b) => new Date(a.transferDate).getTime() - new Date(b.transferDate).getTime()
      );

      const clubNetworkJourney: PlayerJourney = {
        id: `club-network-${hub.club.id}`,
        externalApiId: hub.club.externalApiId,
        slug: hub.club.slug,
        fullName: hub.club.name,
        position: hub.club.leagueName || "Club Transfer Hub",
        currentClub: hub.club.stadium || hub.club.city,
        nationality: hub.club.country,
        marketValueEur: hub.totalIncomingFeesEur + hub.totalOutgoingFeesEur,
        totalDistanceKm: hub.totalNetworkDistanceKm,
        totalFeesEur: hub.totalIncomingFeesEur + hub.totalOutgoingFeesEur,
        lastSyncedAt: new Date().toISOString(),
        source: "database",
        transfers: combinedTransfers.map((t) => ({
          ...t,
          statsNote: t.playerName
            ? `${t.playerName}${t.statsNote ? ` • ${t.statsNote}` : ""}`
            : t.statsNote,
        })),
      };

      set({
        activeClubHub: hub,
        journey: clubNetworkJourney,
        isLoadingJourney: false,
        showDossier: false,
        mode: get().mode === "transfer-directory" ? "explorer" : get().mode,
        progress: 0,
        isPlaying: combinedTransfers.length > 0,
        error: null,
      });
    } catch (err) {
      set({
        isLoadingJourney: false,
        error: err instanceof Error ? err.message : "Failed to load club transfer network.",
      });
    }
  },

  clearClubHub: () => set({ activeClubHub: null }),

  setShowDossier: (showDossier) => set({ showDossier }),

  startJourneyFromDossier: () =>
    set({
      showDossier: false,
      progress: 0,
      isPlaying: true,
    }),

  setIsPlaying: (isPlaying) => set({ isPlaying }),
  togglePlay: () => {
    const { isPlaying, progress } = get();
    if (!isPlaying && progress >= 0.995) {
      set({ progress: 0, isPlaying: true, showDossier: false });
    } else {
      set({ isPlaying: !isPlaying, showDossier: false });
    }
  },
  setProgress: (progress) => set({ progress: Math.max(0, Math.min(1, progress)) }),
  jumpToLeg: (legIndex) => {
    const total = get().journey.transfers.length;
    if (total === 0) return;
    const clamped = Math.max(0, Math.min(total - 1, legIndex));
    const targetProgress = (clamped + 0.78) / total; // Jump into dwell phase so achievement pop-ups show!
    set({ progress: Math.min(0.99, targetProgress), isPlaying: false, showDossier: false });
  },
  setSpeed: (speed) => set({ speed }),
  setFollowCamera: (followCamera) => set({ followCamera }),
  setMode: (mode) => set({ mode }),
  setAspectRatio: (aspectRatio) => set({ aspectRatio }),
  setQuality: (quality) => set({ quality }),
  setMapStyle: (mapStyle) => set({ mapStyle }),
  setCameraPitch: (cameraPitch) => set({ cameraPitch }),
  setShowWatermark: (showWatermark) => set({ showWatermark }),
  setShowFeeBadges: (showFeeBadges) => set({ showFeeBadges }),
  setShowSafeFrame: (showSafeFrame) => set({ showSafeFrame }),
  setStoryHook: (storyHook) => set({ storyHook }),
  setEnableExportAudio: (enableExportAudio) => set({ enableExportAudio }),
  setExportAccentColor: (exportAccentColor) => set({ exportAccentColor }),
  setLanguage: (language) => set({ language }),
  setExportState: (isExporting, exportProgress = 0, exportStatusText = "") =>
    set({ isExporting, exportProgress, exportStatusText }),

  updateClubCoords: (clubId, latitude, longitude, city, country) => {
    const current = get().journey;
    const patchClub = (c: ClubNode): ClubNode =>
      c.id === clubId
        ? {
            ...c,
            latitude,
            longitude,
            city: city ?? c.city,
            country: country ?? c.country,
          }
        : c;

    const updated: PlayerJourney = recalcJourneyTotals({
      ...current,
      transfers: current.transfers.map((t) => ({
        ...t,
        fromClub: patchClub(t.fromClub),
        toClub: patchClub(t.toClub),
      })),
    });

    set({ journey: updated });
  },

  addCustomMilestone: (leg) => {
    const current = get().journey;
    const updated = recalcJourneyTotals({
      ...current,
      currentClub: leg.toClub.name,
      transfers: [...current.transfers, leg],
    });
    set({
      journey: updated,
      progress: Math.max(0, (updated.transfers.length - 0.25) / updated.transfers.length),
      isPlaying: false,
      showDossier: false,
    });
  },

  updateTransferLeg: (legId, patch) => {
    const current = get().journey;
    const updated = recalcJourneyTotals({
      ...current,
      transfers: current.transfers.map((t) =>
        t.id === legId ? { ...t, ...patch } : t
      ),
    });
    set({ journey: updated });
  },

  removeTransferLeg: (legId) => {
    const current = get().journey;
    if (current.transfers.length <= 1) return;
    const remaining = current.transfers.filter((t) => t.id !== legId);
    const updated = recalcJourneyTotals({
      ...current,
      currentClub: remaining[remaining.length - 1]?.toClub.name ?? current.currentClub,
      transfers: remaining,
    });
    set({
      journey: updated,
      progress: Math.min(get().progress, 0.99),
    });
  },

  clearError: () => set({ error: null }),
}));
