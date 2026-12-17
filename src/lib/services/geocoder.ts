import { fetchWithTimeout } from "@/lib/net/safeFetch";

export interface GeocodeResult {
  latitude: number;
  longitude: number;
  city: string;
  country: string;
}

const MIN_INTERVAL_MS = 1100;

let queueTail: Promise<void> = Promise.resolve();
let lastRequestTimestamp = 0;

const memoryCache = new Map<string, GeocodeResult>();

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function clearGeocoderCache(): void {
  memoryCache.clear();
  lastRequestTimestamp = 0;
}

/**
 * Rate-limited Nominatim (OpenStreetMap) geocoder.
 * Enforces a sequential queue with >= 1100ms delay between upstream HTTP requests
 * to respect Nominatim's 1 req/sec usage policy.
 */
export async function geocodeClubLocation(
  clubName: string,
  countryHint?: string | null,
  fetcher: typeof fetch = (input, init) => fetchWithTimeout(input, init, 5000),
  minIntervalMs: number = MIN_INTERVAL_MS
): Promise<GeocodeResult | null> {
  const query = [clubName, countryHint].filter(Boolean).join(", ").trim();
  if (!query) return null;

  const cacheKey = query.toLowerCase();
  const cached = memoryCache.get(cacheKey);
  if (cached) {
    return cached;
  }

  let release!: () => void;
  const currentSlot = new Promise<void>((resolve) => {
    release = resolve;
  });
  const previousSlot = queueTail;
  queueTail = previousSlot.then(() => currentSlot);

  await previousSlot;

  try {
    const again = memoryCache.get(cacheKey);
    if (again) {
      return again;
    }

    const now = Date.now();
    const elapsed = now - lastRequestTimestamp;
    if (lastRequestTimestamp > 0 && elapsed < minIntervalMs) {
      await sleep(minIntervalMs - elapsed);
    }
    lastRequestTimestamp = Date.now();

    const userAgent =
      process.env.NOMINATIM_USER_AGENT || "PitchArc/1.0 (https://pitcharc.io)";
    const url = `https://nominatim.openstreetmap.org/search?format=json&addressdetails=1&limit=1&q=${encodeURIComponent(query)}`;

    const res = await fetcher(url, {
      headers: {
        "User-Agent": userAgent,
        Accept: "application/json",
      },
    });

    if (!res.ok) {
      return null;
    }

    const data = (await res.json()) as Array<{
      lat: string;
      lon: string;
      address?: {
        city?: string;
        town?: string;
        village?: string;
        state?: string;
        country?: string;
      };
    }>;

    if (!Array.isArray(data) || data.length === 0) {
      return null;
    }

    const top = data[0];
    const latitude = Number.parseFloat(top.lat);
    const longitude = Number.parseFloat(top.lon);
    if (Number.isNaN(latitude) || Number.isNaN(longitude)) {
      return null;
    }

    const result: GeocodeResult = {
      latitude,
      longitude,
      city:
        top.address?.city ||
        top.address?.town ||
        top.address?.village ||
        top.address?.state ||
        clubName,
      country: top.address?.country || countryHint || "Unknown",
    };

    memoryCache.set(cacheKey, result);
    return result;
  } catch {
    return null;
  } finally {
    release();
  }
}
