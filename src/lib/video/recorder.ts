import {
  buildJourneyArcs,
  getJourneyDurationSeconds,
  sampleJourneyAtProgress,
} from "@/lib/geo/arcBuilder";
import { drawCompositeFrame, getExportDimensions } from "@/lib/video/compositeRenderer";
import type { AspectRatio, ExportQuality, PlayerJourney } from "@/types/studio";

export interface RecordJourneyVideoOptions {
  mapCanvas: HTMLCanvasElement;
  journey: PlayerJourney;
  aspectRatio: AspectRatio;
  quality: ExportQuality;
  showWatermark: boolean;
  showFeeBadges: boolean;
  storyHook?: string;
  accentColor?: string;
  playbackSpeed?: number;
  enableAudio?: boolean;
  projectLngLat?: (lng: number, lat: number) => { x: number; y: number } | null;
  mapViewportWidth?: number;
  mapViewportHeight?: number;
  syncMapToProgress: (progress: number) => void;
  onProgress: (percent: number, statusText: string) => void;
}

function selectSupportedMimeType(): { mimeType: string; extension: string } {
  const candidates = [
    { mimeType: "video/mp4;codecs=avc1.42E01E", extension: "mp4" },
    { mimeType: "video/mp4", extension: "mp4" },
    { mimeType: "video/webm;codecs=vp9", extension: "webm" },
    { mimeType: "video/webm;codecs=vp8", extension: "webm" },
    { mimeType: "video/webm", extension: "webm" },
  ];

  for (const c of candidates) {
    if (typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported(c.mimeType)) {
      return c;
    }
  }
  return { mimeType: "video/webm", extension: "webm" };
}

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

function loadProxiedImage(url: string | null | undefined, timeoutMs = 2500): Promise<HTMLImageElement | null> {
  if (!url) return Promise.resolve(null);
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    const timer = setTimeout(() => resolve(null), timeoutMs);
    img.onload = () => {
      clearTimeout(timer);
      resolve(img);
    };
    img.onerror = () => {
      clearTimeout(timer);
      resolve(null);
    };
    const isSameOrigin = url.startsWith("/") || url.startsWith("data:");
    img.src = isSameOrigin ? url : `/api/media-proxy?url=${encodeURIComponent(url)}`;
  });
}

function createBroadcastAudioEngine() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    const ctx = new AudioCtx();
    const dest = ctx.createMediaStreamDestination();

    const playLandingChime = (isHighFee: boolean) => {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(isHighFee ? 587.33 : 440, now);
      osc.frequency.exponentialRampToValueAtTime(isHighFee ? 880 : 659.25, now + 0.16);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.14, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.42);
      osc.connect(gain);
      gain.connect(dest);
      osc.start(now);
      osc.stop(now + 0.45);
    };

    const playTakeoffWhoosh = () => {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(160, now);
      osc.frequency.exponentialRampToValueAtTime(320, now + 0.25);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.06, now + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);
      osc.connect(gain);
      gain.connect(dest);
      osc.start(now);
      osc.stop(now + 0.3);
    };

    return {
      audioTrack: dest.stream.getAudioTracks()[0] ?? null,
      playLandingChime,
      playTakeoffWhoosh,
      close: () => {
        void ctx.close().catch(() => {});
      },
    };
  } catch {
    return null;
  }
}

/**
 * Records the full player transfer journey from progress 0 -> 1 onto a hidden 2D composite canvas
 * (with preloaded CORS-safe player portrait, club crests, city labels, and optional broadcast audio)
 * and downloads the resulting video file directly in the browser.
 */
export async function recordJourneyVideo({
  mapCanvas,
  journey,
  aspectRatio,
  quality,
  showWatermark,
  showFeeBadges,
  storyHook,
  accentColor,
  playbackSpeed = 1,
  enableAudio = true,
  projectLngLat,
  mapViewportWidth,
  mapViewportHeight,
  syncMapToProgress,
  onProgress,
}: RecordJourneyVideoOptions): Promise<void> {
  if (typeof MediaRecorder === "undefined") {
    throw new Error("MediaRecorder API is not supported in this browser.");
  }

  const { width, height } = getExportDimensions(aspectRatio, quality);
  const compositeCanvas = document.createElement("canvas");
  compositeCanvas.width = width;
  compositeCanvas.height = height;

  const ctx = compositeCanvas.getContext("2d");
  if (!ctx) {
    throw new Error("Could not initialize 2D composite canvas context.");
  }

  const arcs = buildJourneyArcs(journey.transfers);
  if (arcs.length === 0) {
    throw new Error("No transfer legs available to record.");
  }

  onProgress(2, "Loading portraits & club crests...");

  // Preload player photo & club crests via CORS-safe proxy
  const clubLogoUrls = new Map<string, string | null | undefined>();
  for (const t of journey.transfers) {
    if (!clubLogoUrls.has(t.fromClub.id)) clubLogoUrls.set(t.fromClub.id, t.fromClub.logoUrl);
    if (!clubLogoUrls.has(t.toClub.id)) clubLogoUrls.set(t.toClub.id, t.toClub.logoUrl);
  }

  const [playerPhoto, ...clubLogoEntries] = await Promise.all([
    loadProxiedImage(journey.photoUrl),
    ...Array.from(clubLogoUrls.entries()).map(async ([id, url]) => {
      const img = await loadProxiedImage(url);
      return [id, img] as const;
    }),
  ]);

  const clubLogos = new Map<string, HTMLImageElement>();
  for (const [id, img] of clubLogoEntries) {
    if (img) clubLogos.set(id, img);
  }

  const { mimeType, extension } = selectSupportedMimeType();
  const videoStream = compositeCanvas.captureStream(60);
  const audioEngine = enableAudio ? createBroadcastAudioEngine() : null;

  const combinedTracks: MediaStreamTrack[] = [...videoStream.getVideoTracks()];
  if (audioEngine?.audioTrack) {
    combinedTracks.push(audioEngine.audioTrack);
  }
  const combinedStream = new MediaStream(combinedTracks);
  const chunks: BlobPart[] = [];

  const recorder = new MediaRecorder(combinedStream, {
    mimeType,
    videoBitsPerSecond: quality === "1080p" ? 8_000_000 : 4_500_000,
  });

  recorder.ondataavailable = (ev) => {
    if (ev.data && ev.data.size > 0) {
      chunks.push(ev.data);
    }
  };

  const stoppedPromise = new Promise<Blob>((resolve, reject) => {
    recorder.onstop = () => {
      resolve(new Blob(chunks, { type: mimeType }));
    };
    recorder.onerror = () => {
      reject(new Error("Video recording failed during MediaRecorder capture."));
    };
  });

  const speedFactor = Math.max(0.5, Math.min(2, playbackSpeed));
  const durationMs = (getJourneyDurationSeconds(arcs.length) * 1000) / speedFactor;
  onProgress(6, `Initializing ${quality} (${width}×${height})...`);

  // Prime first frame
  syncMapToProgress(0);
  await new Promise((r) => setTimeout(r, 120));

  recorder.start(100);
  const startTime = performance.now();
  let lastLegSound = -1;
  let lastDwellSound = -1;

  await new Promise<void>((resolve) => {
    const step = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / durationMs);

      syncMapToProgress(progress);
      const sample = sampleJourneyAtProgress(arcs, progress);
      if (sample) {
        if (audioEngine) {
          if (sample.activeLegIndex !== lastLegSound) {
            lastLegSound = sample.activeLegIndex;
            audioEngine.playTakeoffWhoosh();
          }
          if (sample.phase === "dwell" && sample.activeLegIndex !== lastDwellSound) {
            lastDwellSound = sample.activeLegIndex;
            audioEngine.playLandingChime((sample.activeLeg.feeEur ?? 0) >= 50_000_000);
          }
        }

        drawCompositeFrame({
          ctx,
          width,
          height,
          mapCanvas,
          journey,
          sample,
          progress,
          aspectRatio,
          showWatermark,
          showFeeBadges,
          storyHook,
          accentColor,
          playerPhoto,
          clubLogos,
          projectLngLat,
          mapViewportWidth,
          mapViewportHeight,
        });
      }

      onProgress(
        Math.min(98, 6 + Math.round(progress * 92)),
        `Capturing leg ${(sample?.activeLegIndex ?? 0) + 1}/${arcs.length}...`
      );

      if (progress < 1) {
        requestAnimationFrame(step);
      } else {
        setTimeout(() => resolve(), 350);
      }
    };

    requestAnimationFrame(step);
  });

  onProgress(99, "Finalizing video file...");
  recorder.stop();
  audioEngine?.close();

  const blob = await stoppedPromise;
  const slug = journey.fullName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  const ratioTag = aspectRatio === "9:16" ? "9x16" : "16x9";
  triggerDownload(blob, `pitcharc-${slug}-${ratioTag}-${quality}.${extension}`);
  onProgress(100, "Download started!");
}

export interface CaptureSnapshotOptions {
  mapCanvas: HTMLCanvasElement;
  journey: PlayerJourney;
  progress: number;
  aspectRatio: AspectRatio;
  quality: ExportQuality;
  showWatermark: boolean;
  showFeeBadges: boolean;
  storyHook?: string;
  accentColor?: string;
  projectLngLat?: (lng: number, lat: number) => { x: number; y: number } | null;
  mapViewportWidth?: number;
  mapViewportHeight?: number;
}

export async function captureJourneySnapshot(
  options: CaptureSnapshotOptions
): Promise<void> {
  const {
    mapCanvas,
    journey,
    progress,
    aspectRatio,
    quality,
    showWatermark,
    showFeeBadges,
    storyHook,
    accentColor,
    projectLngLat,
    mapViewportWidth,
    mapViewportHeight,
  } = options;

  const arcs = buildJourneyArcs(journey.transfers);
  if (arcs.length === 0) {
    throw new Error("No transfer legs available to capture.");
  }

  const { width, height } = getExportDimensions(aspectRatio, quality);
  const offscreen = document.createElement("canvas");
  offscreen.width = width;
  offscreen.height = height;

  const ctx = offscreen.getContext("2d");
  if (!ctx) {
    throw new Error("2D canvas context unavailable for snapshot.");
  }

  const clubLogoUrls = new Map<string, string>();
  for (const leg of journey.transfers) {
    if (leg.fromClub.logoUrl) clubLogoUrls.set(leg.fromClub.id, leg.fromClub.logoUrl);
    if (leg.toClub.logoUrl) clubLogoUrls.set(leg.toClub.id, leg.toClub.logoUrl);
  }

  const [playerPhoto, ...clubEntries] = await Promise.all([
    loadProxiedImage(journey.photoUrl, 3000),
    ...Array.from(clubLogoUrls.entries()).map(async ([id, url]) => {
      const img = await loadProxiedImage(url, 3000);
      return [id, img] as const;
    }),
  ]);

  const clubLogos = new Map<string, HTMLImageElement>();
  for (const [id, img] of clubEntries) {
    if (img) clubLogos.set(id, img);
  }

  const clampedProgress = Math.max(0.001, Math.min(1, progress));
  const sample = sampleJourneyAtProgress(arcs, clampedProgress);
  if (sample) {
    drawCompositeFrame({
      ctx,
      width,
      height,
      mapCanvas,
      journey,
      sample,
      progress: clampedProgress,
      aspectRatio,
      showWatermark,
      showFeeBadges,
      storyHook,
      accentColor,
      playerPhoto,
      clubLogos,
      projectLngLat,
      mapViewportWidth,
      mapViewportHeight,
    });
  }

  const blob = await new Promise<Blob | null>((resolve) =>
    offscreen.toBlob((b) => resolve(b), "image/png", 1.0)
  );
  if (!blob) {
    throw new Error("Failed to encode PNG snapshot.");
  }

  const slug = journey.fullName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  const ratioTag = aspectRatio === "9:16" ? "9x16" : "16x9";
  triggerDownload(blob, `pitcharc-${slug}-${ratioTag}-${quality}.png`);
}
