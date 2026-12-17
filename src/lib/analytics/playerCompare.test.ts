import { describe, expect, it } from "vitest";
import {
  buildPlayerComparison,
  getTotalTrophiesCount,
  getUniqueClubsCount,
  getUniqueCountriesCount,
} from "./playerCompare";
import { SEED_JOURNEYS } from "@/lib/data/seedPlayers";

describe("playerCompare", () => {
  it("computes unique clubs, countries, and trophy totals", () => {
    const haaland = SEED_JOURNEYS[0];
    expect(getUniqueClubsCount(haaland)).toBeGreaterThanOrEqual(4);
    expect(getUniqueCountriesCount(haaland)).toBeGreaterThanOrEqual(3);
    expect(getTotalTrophiesCount(haaland)).toBeGreaterThanOrEqual(0);
  });

  it("builds 8 head-to-head comparison rows with accurate winners", () => {
    const left = SEED_JOURNEYS[0];
    const right = SEED_JOURNEYS[1] ?? SEED_JOURNEYS[0];
    const rows = buildPlayerComparison(left, right);

    expect(rows).toHaveLength(8);
    expect(rows.map((r) => r.key)).toEqual([
      "marketValue",
      "totalFees",
      "distance",
      "transfers",
      "clubsAndCountries",
      "goals",
      "apps",
      "trophies",
    ]);

    for (const row of rows) {
      if (row.leftValue > row.rightValue) expect(row.winner).toBe("left");
      else if (row.rightValue > row.leftValue) expect(row.winner).toBe("right");
      else expect(row.winner).toBe("tie");
    }
  });
});
