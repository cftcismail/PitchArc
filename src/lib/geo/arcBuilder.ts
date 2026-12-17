import * as turf from "@turf/turf";
import type { TransferLeg } from "@/types/studio";

export type LngLat = [number, number];

export interface BuiltTransferArc {
  leg: TransferLeg;
  coordinates: LngLat[];
  distanceKm: number;
  startBearing: number;
}

export interface JourneyPlaybackSample {
  activeLegIndex: number;
  phase: "flight" | "dwell";
  legFlightProgress: number; // 0..1
  planePosition: LngLat;
  planeBearing: number;
  completedLegIndices: number[];
  activeArcCoords: LngLat[];
  cumulativeDistanceKm: number;
  cumulativeFeesEur: number;
  activeLeg: TransferLeg;
}

const ARC_POINTS = 120;
const FLIGHT_RATIO = 0.72; // 72% flight, 28% dwell time at destination

function buildSyntheticShortArc(from: LngLat, to: LngLat, points: number): LngLat[] {
  const coords: LngLat[] = [];
  const dx = to[0] - from[0];
  const dy = to[1] - from[1];
  const dist = Math.hypot(dx, dy);
  const bump = Math.max(0.06, dist * 0.45);
  // Perpendicular normal for a clean curved arc even for same-city derbies
  const nx = dist > 0.0001 ? -dy / dist : 0;
  const ny = dist > 0.0001 ? dx / dist : 1;

  for (let i = 0; i <= points; i++) {
    const t = i / points;
    const arch = Math.sin(Math.PI * t) * bump;
    const lng = from[0] + dx * t + nx * arch;
    const lat = from[1] + dy * t + ny * arch;
    coords.push([lng, lat]);
  }
  return coords;
}

/**
 * Generates a curved geographic arc with subtle broadcast elevation for a transfer leg.
 * Handles same-city / very short transfers gracefully without degenerate geometry.
 */
export function buildTransferArc(leg: TransferLeg, npoints: number = ARC_POINTS): BuiltTransferArc {
  const from: LngLat = [leg.fromClub.longitude, leg.fromClub.latitude];
  const to: LngLat = [leg.toClub.longitude, leg.toClub.latitude];

  const distanceKm = Math.round(
    turf.distance(turf.point(from), turf.point(to), { units: "kilometers" })
  );

  let coordinates: LngLat[] = [];

  if (distanceKm < 15) {
    coordinates = buildSyntheticShortArc(from, to, npoints);
  } else {
    try {
      const gc = turf.greatCircle(turf.point(from), turf.point(to), { npoints });
      if (gc.geometry.type === "LineString") {
        coordinates = gc.geometry.coordinates as LngLat[];
      } else if (gc.geometry.type === "MultiLineString") {
        // Flatten antimeridian split segments cleanly
        coordinates = gc.geometry.coordinates.flat() as LngLat[];
      }

      // Add a gentle broadcast curve offset so even N-S European routes look like elegant arcs
      if (coordinates.length >= 2 && distanceKm < 4000) {
        const dx = to[0] - from[0];
        const dy = to[1] - from[1];
        const chord = Math.hypot(dx, dy) || 1;
        const curveStrength = Math.min(2.6, chord * 0.14);
        // Curve slightly northward/outward for visual elegance
        const nx = -dy / chord;
        const ny = dx / chord;
        const sign = ny >= 0 ? 1 : -1;

        coordinates = coordinates.map(([lng, lat], idx) => {
          const t = idx / (coordinates.length - 1);
          const offset = Math.sin(Math.PI * t) * curveStrength * sign;
          return [lng + nx * offset, Math.max(-84, Math.min(84, lat + ny * offset))];
        });
      }
    } catch {
      coordinates = buildSyntheticShortArc(from, to, npoints);
    }
  }

  if (coordinates.length < 2) {
    coordinates = [from, to];
  }

  const startBearing = normalizeBearing(
    turf.bearing(turf.point(coordinates[0]), turf.point(coordinates[1]))
  );

  return {
    leg,
    coordinates,
    distanceKm,
    startBearing,
  };
}

export function buildJourneyArcs(transfers: TransferLeg[]): BuiltTransferArc[] {
  return transfers.map((leg) => buildTransferArc(leg));
}

export function normalizeBearing(bearing: number): number {
  return ((bearing % 360) + 360) % 360;
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

/**
 * Samples the complete journey animation state at a normalized progress value [0..1].
 */
export function sampleJourneyAtProgress(
  arcs: BuiltTransferArc[],
  rawProgress: number
): JourneyPlaybackSample | null {
  if (arcs.length === 0) return null;

  const progress = Math.max(0, Math.min(1, rawProgress));
  const scaled = progress * arcs.length;
  const activeLegIndex = Math.min(arcs.length - 1, Math.floor(scaled));
  const localT = progress >= 1 ? 1 : scaled - activeLegIndex;

  const activeArc = arcs[activeLegIndex];
  const phase: "flight" | "dwell" = localT < FLIGHT_RATIO ? "flight" : "dwell";
  const rawFlightT = phase === "flight" ? localT / FLIGHT_RATIO : 1;
  const legFlightProgress = easeInOutCubic(Math.max(0, Math.min(1, rawFlightT)));

  const coords = activeArc.coordinates;
  const exactIndex = legFlightProgress * (coords.length - 1);
  const idx = Math.min(coords.length - 1, Math.floor(exactIndex));
  const nextIdx = Math.min(coords.length - 1, idx + 1);
  const frac = exactIndex - idx;

  const p0 = coords[idx];
  const p1 = coords[nextIdx];
  const planePosition: LngLat = [
    p0[0] + (p1[0] - p0[0]) * frac,
    p0[1] + (p1[1] - p0[1]) * frac,
  ];

  const lookAheadIdx = Math.min(coords.length - 1, idx + 2);
  const bearingFrom = idx === lookAheadIdx ? coords[Math.max(0, idx - 1)] : coords[idx];
  const bearingTo = coords[lookAheadIdx];
  const planeBearing =
    bearingFrom[0] === bearingTo[0] && bearingFrom[1] === bearingTo[1]
      ? activeArc.startBearing
      : normalizeBearing(turf.bearing(turf.point(bearingFrom), turf.point(bearingTo)));

  const activeArcCoords = coords.slice(0, idx + 1);
  if (frac > 0 && idx < coords.length - 1) {
    activeArcCoords.push(planePosition);
  }
  if (activeArcCoords.length < 2) {
    activeArcCoords.push(planePosition);
  }

  const completedLegIndices: number[] = [];
  let cumulativeDistanceKm = 0;
  let cumulativeFeesEur = 0;

  for (let i = 0; i < activeLegIndex; i++) {
    completedLegIndices.push(i);
    cumulativeDistanceKm += arcs[i].distanceKm;
    cumulativeFeesEur += arcs[i].leg.feeEur ?? 0;
  }

  cumulativeDistanceKm += Math.round(activeArc.distanceKm * legFlightProgress);
  if (phase === "dwell" || legFlightProgress > 0.85) {
    cumulativeFeesEur += activeArc.leg.feeEur ?? 0;
  } else {
    cumulativeFeesEur += Math.round((activeArc.leg.feeEur ?? 0) * legFlightProgress);
  }

  return {
    activeLegIndex,
    phase,
    legFlightProgress,
    planePosition,
    planeBearing,
    completedLegIndices,
    activeArcCoords,
    cumulativeDistanceKm,
    cumulativeFeesEur,
    activeLeg: activeArc.leg,
  };
}

/**
 * Total studio playback duration in seconds (3.5s per transfer leg at 1x speed).
 */
export function getJourneyDurationSeconds(legCount: number): number {
  return Math.max(4, legCount * 3.5);
}
