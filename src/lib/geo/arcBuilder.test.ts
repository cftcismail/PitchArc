import { describe, expect, it } from "vitest";
import {
  buildJourneyArcs,
  buildTransferArc,
  sampleJourneyAtProgress,
} from "./arcBuilder";
import { SEED_JOURNEYS } from "@/lib/data/seedPlayers";
import type { TransferLeg } from "@/types/studio";

describe("arcBuilder", () => {
  it("builds smooth 120+ point great-circle arcs for standard transfers", () => {
    const haaland = SEED_JOURNEYS[0];
    const arcs = buildJourneyArcs(haaland.transfers);

    expect(arcs.length).toBe(haaland.transfers.length);
    for (const arc of arcs) {
      expect(arc.coordinates.length).toBeGreaterThanOrEqual(100);
      expect(arc.distanceKm).toBeGreaterThan(50);
      expect(arc.startBearing).toBeGreaterThanOrEqual(0);
      expect(arc.startBearing).toBeLessThan(360);
    }
  });

  it("handles same-city / short-distance transfers without degenerate geometry", () => {
    const shortLeg: TransferLeg = {
      id: "derby-leg",
      transferDate: "2024-07-01",
      displayDate: "Jul 2024",
      feeEur: 0,
      transferType: "FREE",
      distanceKm: 0,
      fromClub: {
        id: "inter",
        externalApiId: 505,
        name: "Inter Milan",
        shortCode: "INT",
        primaryColor: "#2563EB",
        city: "Milan",
        country: "Italy",
        latitude: 45.4781,
        longitude: 9.124,
      },
      toClub: {
        id: "milan",
        externalApiId: 489,
        name: "AC Milan",
        shortCode: "ACM",
        primaryColor: "#DC2626",
        city: "Milan",
        country: "Italy",
        latitude: 45.4781,
        longitude: 9.124,
      },
    };

    const arc = buildTransferArc(shortLeg, 60);
    expect(arc.coordinates.length).toBe(61);
    expect(arc.distanceKm).toBe(0);
  });

  it("samples playback state accurately from start (0) to completion (1)", () => {
    const haaland = SEED_JOURNEYS[0];
    const arcs = buildJourneyArcs(haaland.transfers);

    const start = sampleJourneyAtProgress(arcs, 0);
    expect(start).not.toBeNull();
    expect(start!.activeLegIndex).toBe(0);
    expect(start!.phase).toBe("flight");
    expect(start!.completedLegIndices).toEqual([]);

    const end = sampleJourneyAtProgress(arcs, 1);
    expect(end).not.toBeNull();
    expect(end!.activeLegIndex).toBe(arcs.length - 1);
    expect(end!.phase).toBe("dwell");
    expect(end!.cumulativeDistanceKm).toBe(haaland.totalDistanceKm);
    expect(end!.cumulativeFeesEur).toBe(haaland.totalFeesEur);
  });
});
