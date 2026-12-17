import { beforeEach, describe, expect, it, vi } from "vitest";
import { clearGeocoderCache, geocodeClubLocation } from "./geocoder";

describe("geocoder", () => {
  beforeEach(() => {
    clearGeocoderCache();
  });

  it("enforces sequential rate-limiting delay and caches repeated lookups", async () => {
    const timestamps: number[] = [];
    const mockFetch = vi.fn(async () => {
      timestamps.push(Date.now());
      return new Response(
        JSON.stringify([
          {
            lat: "51.4926",
            lon: "7.4519",
            address: { city: "Dortmund", country: "Germany" },
          },
        ]),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }) as unknown as typeof fetch;

    const first = await geocodeClubLocation("Borussia Dortmund", "Germany", mockFetch, 60);
    const secondCached = await geocodeClubLocation("Borussia Dortmund", "Germany", mockFetch, 60);
    const thirdNew = await geocodeClubLocation("Manchester City", "UK", mockFetch, 60);

    expect(first?.city).toBe("Dortmund");
    expect(secondCached).toEqual(first);
    expect(thirdNew?.latitude).toBeCloseTo(51.4926, 3);
    expect(mockFetch).toHaveBeenCalledTimes(2);
    expect(timestamps[1] - timestamps[0]).toBeGreaterThanOrEqual(45);
  });
});
