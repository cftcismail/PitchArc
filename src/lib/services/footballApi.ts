import { fetchWithTimeout } from "@/lib/net/safeFetch";
import type { PlayerSummary, TransferType } from "@/types/studio";

export interface ExternalTransferItem {
  date: string;
  type: TransferType;
  feeEur: number | null;
  fromClub: {
    externalApiId: number;
    name: string;
    logoUrl: string | null;
  };
  toClub: {
    externalApiId: number;
    name: string;
    logoUrl: string | null;
  };
}

export interface ExternalPlayerTransfersResponse {
  player: {
    externalApiId: number;
    fullName: string;
    nationality?: string | null;
    photoUrl?: string | null;
  };
  transfers: ExternalTransferItem[];
}

export function isFootballApiConfigured(): boolean {
  return Boolean(process.env.API_FOOTBALL_KEY && process.env.API_FOOTBALL_KEY.trim().length > 0);
}

function getApiHeaders(): HeadersInit {
  const key = process.env.API_FOOTBALL_KEY || "";
  const host = process.env.API_FOOTBALL_HOST || "v3.football.api-sports.io";
  return {
    "x-apisports-key": key,
    "x-rapidapi-key": key,
    "x-rapidapi-host": host,
  };
}

function getBaseUrl(): string {
  const host = process.env.API_FOOTBALL_HOST || "v3.football.api-sports.io";
  return `https://${host}`;
}

function parseApiTransferType(rawType: string | null | undefined): {
  type: TransferType;
  feeEur: number | null;
} {
  const normalized = (rawType || "").trim();
  if (!normalized || normalized.toLowerCase() === "n/a") {
    return { type: "TRANSFER", feeEur: null };
  }
  if (/loan/i.test(normalized)) {
    return { type: "LOAN", feeEur: null };
  }
  if (/free/i.test(normalized)) {
    return { type: "FREE", feeEur: 0 };
  }
  const match = normalized.match(/([\d.]+)\s*([MK])?/i);
  if (match) {
    const num = Number.parseFloat(match[1]);
    const unit = (match[2] || "").toUpperCase();
    if (!Number.isNaN(num)) {
      const multiplier = unit === "M" ? 1_000_000 : unit === "K" ? 1_000 : 1;
      return { type: "TRANSFER", feeEur: Math.round(num * multiplier) };
    }
  }
  return { type: "TRANSFER", feeEur: null };
}

export async function searchPlayersExternal(query: string): Promise<PlayerSummary[]> {
  if (!isFootballApiConfigured() || query.trim().length < 3) {
    return [];
  }

  try {
    const url = `${getBaseUrl()}/players/profiles?search=${encodeURIComponent(query.trim())}`;
    const res = await fetchWithTimeout(url, { headers: getApiHeaders(), next: { revalidate: 3600 } }, 6000);
    if (!res.ok) return [];

    const json = (await res.json()) as {
      response?: Array<{
        player: {
          id: number;
          name: string;
          nationality?: string;
          photo?: string;
          position?: string;
        };
      }>;
    };

    return (json.response || []).slice(0, 10).map((entry) => ({
      id: `ext-${entry.player.id}`,
      externalApiId: entry.player.id,
      fullName: entry.player.name,
      nationality: entry.player.nationality ?? null,
      photoUrl: entry.player.photo ?? null,
      position: entry.player.position,
      source: "api-football",
    }));
  } catch {
    return [];
  }
}

export async function fetchPlayerTransfersExternal(
  externalPlayerId: number
): Promise<ExternalPlayerTransfersResponse | null> {
  if (!isFootballApiConfigured()) {
    return null;
  }

  try {
    const url = `${getBaseUrl()}/transfers?player=${externalPlayerId}`;
    const res = await fetchWithTimeout(url, { headers: getApiHeaders(), cache: "no-store" }, 7000);
    if (!res.ok) return null;

    const json = (await res.json()) as {
      response?: Array<{
        player: { id: number; name: string };
        transfers: Array<{
          date: string;
          type: string | null;
          teams: {
            in: { id: number; name: string; logo: string | null };
            out: { id: number; name: string; logo: string | null };
          };
        }>;
      }>;
    };

    const first = json.response?.[0];
    if (!first) return null;

    const transfers: ExternalTransferItem[] = first.transfers
      .filter((t) => t.teams?.in?.id && t.teams?.out?.id)
      .map((t) => {
        const parsed = parseApiTransferType(t.type);
        return {
          date: t.date,
          type: parsed.type,
          feeEur: parsed.feeEur,
          fromClub: {
            externalApiId: t.teams.out.id,
            name: t.teams.out.name,
            logoUrl: t.teams.out.logo,
          },
          toClub: {
            externalApiId: t.teams.in.id,
            name: t.teams.in.name,
            logoUrl: t.teams.in.logo,
          },
        };
      })
      .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

    return {
      player: {
        externalApiId: first.player.id,
        fullName: first.player.name,
      },
      transfers,
    };
  } catch {
    return null;
  }
}
