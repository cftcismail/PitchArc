import { NextRequest, NextResponse } from "next/server";
import { getPrismaClient } from "@/lib/db/prisma";
import { searchSeedPlayers } from "@/lib/data/seedPlayers";
import { searchPlayersExternal } from "@/lib/services/footballApi";
import type { PlayerSummary } from "@/types/studio";

export async function GET(request: NextRequest) {
  const query = (request.nextUrl.searchParams.get("q") || "").trim();
  const results: PlayerSummary[] = [];
  const seenExternalIds = new Set<number>();

  // 1. Check local PostgreSQL (Supabase) first if configured
  const prisma = getPrismaClient();
  if (prisma && query.length > 0) {
    try {
      const dbPlayers = await prisma.player.findMany({
        where: {
          fullName: {
            contains: query,
            mode: "insensitive",
          },
        },
        take: 10,
      });

      for (const p of dbPlayers) {
        seenExternalIds.add(p.externalApiId);
        results.push({
          id: p.id,
          externalApiId: p.externalApiId,
          fullName: p.fullName,
          nationality: p.nationality,
          photoUrl: p.photoUrl,
          source: "database",
        });
      }
    } catch {
      // Fall through cleanly if DB is temporarily unreachable
    }
  }

  // 2. Include verified demo seed matches
  for (const seed of searchSeedPlayers(query)) {
    if (!seenExternalIds.has(seed.externalApiId)) {
      seenExternalIds.add(seed.externalApiId);
      results.push(seed);
    }
  }

  // 3. Query API-Football if local results are insufficient
  if (results.length < 5 && query.length >= 3) {
    const external = await searchPlayersExternal(query);
    for (const p of external) {
      if (!seenExternalIds.has(p.externalApiId)) {
        seenExternalIds.add(p.externalApiId);
        results.push(p);
      }
    }
  }

  return NextResponse.json({
    query,
    count: results.length,
    players: results,
  });
}
