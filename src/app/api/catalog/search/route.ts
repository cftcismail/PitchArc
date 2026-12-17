import { NextRequest, NextResponse } from "next/server";
import { getSupabaseClient } from "@/lib/db/supabase";
import { searchWikidataSports } from "@/lib/services/wikidata";
import { searchPlayersExternal } from "@/lib/services/footballApi";
import { searchSeedPlayers } from "@/lib/data/seedPlayers";
import { deriveClubColor, deriveClubShortCode } from "@/lib/geo/formatters";
import type { CatalogSearchItem } from "@/types/studio";

const SPORTSDB = "https://www.thesportsdb.com/api/v1/json/123";

async function searchSportsDbClubs(query: string): Promise<CatalogSearchItem[]> {
  if (query.length < 3) return [];
  try {
    const res = await fetch(
      `${SPORTSDB}/searchteams.php?t=${encodeURIComponent(query)}`,
      { next: { revalidate: 3600 } }
    );
    if (!res.ok) return [];
    const json = (await res.json()) as {
      teams?: Array<{
        idTeam: string;
        idAPIfootball?: string | null;
        strTeam: string;
        strTeamShort?: string | null;
        strSport?: string | null;
        strBadge?: string | null;
        strLogo?: string | null;
        strLeague?: string | null;
        strCountry?: string | null;
        strLocation?: string | null;
      }> | null;
    };

    return (json.teams || [])
      .filter((t) => !t.strSport || t.strSport.toLowerCase() === "soccer")
      .slice(0, 8)
      .map((t) => {
        const apiId = t.idAPIfootball ? Number.parseInt(t.idAPIfootball, 10) : null;
        const logoUrl =
          t.strBadge ||
          t.strLogo ||
          (apiId && !Number.isNaN(apiId)
            ? `https://media.api-sports.io/football/teams/${apiId}.png`
            : null);

        return {
          entityType: "club" as const,
          id: `name-${encodeURIComponent(t.strTeam)}`,
          externalApiId: apiId && !Number.isNaN(apiId) ? apiId : null,
          wikidataId: null,
          slug: `name-${encodeURIComponent(t.strTeam)}`,
          title: t.strTeam,
          subtitle: [t.strLocation, t.strCountry, t.strLeague].filter(Boolean).join(" • "),
          badgeCode: (t.strTeamShort || deriveClubShortCode(t.strTeam)).toUpperCase().slice(0, 3),
          accentColor: deriveClubColor(t.strTeam),
          imageUrl: logoUrl,
          country: t.strCountry || "World",
          transferCount: 0,
          marketValueEur: null,
          source: "wikidata" as const,
        };
      });
  } catch {
    return [];
  }
}

export async function GET(request: NextRequest) {
  const q = (request.nextUrl.searchParams.get("q") || "").trim();
  const typeParam = request.nextUrl.searchParams.get("type") || "all";
  const entityFilter: "all" | "players" | "clubs" =
    typeParam === "players" || typeParam === "clubs" ? typeParam : "all";
  const includeLive = request.nextUrl.searchParams.get("live") !== "false";

  const results: CatalogSearchItem[] = [];
  const seenKeys = new Set<string>();

  const pushUnique = (item: CatalogSearchItem) => {
    const key = `${item.entityType}:${item.wikidataId || item.slug || item.id}`.toLowerCase();
    const titleKey = `${item.entityType}:name:${item.title.toLowerCase().trim()}`;
    if (seenKeys.has(key) || seenKeys.has(titleKey)) return;
    seenKeys.add(key);
    seenKeys.add(titleKey);
    results.push(item);
  };

  // Run Supabase DB + Live Global (Wikidata + TheSportsDB clubs) in parallel!
  const supabase = getSupabaseClient();

  const [dbRows, wikiHits, tsdbClubHits] = await Promise.all([
    supabase
      ? Promise.resolve(
          supabase.rpc("search_pitcharc_catalog", {
            search_query: q,
            entity_filter: entityFilter,
            max_results: 24,
          })
        )
          .then((r) => (Array.isArray(r.data) ? r.data : []))
          .catch(() => [])
      : Promise.resolve([]),
    includeLive && q.length >= 2
      ? searchWikidataSports(q, entityFilter)
      : Promise.resolve([]),
    includeLive && q.length >= 3 && entityFilter !== "players"
      ? searchSportsDbClubs(q)
      : Promise.resolve([]),
  ]);

  // 1. Supabase instant DB hits first
  for (const row of dbRows) {
    pushUnique({
      entityType: row.entity_type as "player" | "club",
      id: row.id,
      externalApiId: row.external_api_id ?? null,
      wikidataId: row.wikidata_id ?? null,
      slug: row.slug,
      title: row.title,
      subtitle: row.subtitle || "",
      badgeCode: row.badge_code || "ARC",
      accentColor: row.accent_color || "#C8FF00",
      imageUrl: row.image_url || null,
      country: row.country || "World",
      transferCount: Number(row.transfer_count || 0),
      marketValueEur: row.market_value_eur != null ? Number(row.market_value_eur) : null,
      source: (row.source as CatalogSearchItem["source"]) || "database",
    });
  }

  // Fallback to local seed only if Supabase unavailable
  if (results.length === 0 && !supabase && entityFilter !== "clubs") {
    for (const p of searchSeedPlayers(q)) {
      pushUnique({
        entityType: "player",
        id: p.id,
        externalApiId: p.externalApiId,
        wikidataId: null,
        slug: p.id,
        title: p.fullName,
        subtitle: [p.position, p.currentClub, p.nationality].filter(Boolean).join(" • "),
        badgeCode: "PLY",
        accentColor: "#C8FF00",
        country: p.nationality || "World",
        transferCount: 0,
        marketValueEur: p.marketValueEur ?? null,
        source: "demo",
      });
    }
  }

  // 2. Global TheSportsDB club hits (every league & division worldwide, with real crests!)
  for (const hit of tsdbClubHits) {
    pushUnique(hit);
  }

  // 3. Global Wikidata hits (every player & club worldwide, EN + TR!)
  for (const hit of wikiHits) {
    pushUnique(hit);
  }

  // 4. Optional API-Football enrichment if configured
  if (includeLive && q.length >= 3 && entityFilter !== "clubs" && results.length < 12) {
    const apiHits = await searchPlayersExternal(q);
    for (const p of apiHits) {
      pushUnique({
        entityType: "player",
        id: p.id,
        externalApiId: p.externalApiId,
        wikidataId: null,
        slug: `ext-${p.externalApiId}`,
        title: p.fullName,
        subtitle: [p.position, p.nationality].filter(Boolean).join(" • ") || "API-Football",
        badgeCode: "API",
        accentColor: "#00E5FF",
        country: p.nationality || "World",
        transferCount: 0,
        marketValueEur: null,
        source: "api-football",
      });
    }
  }

  return NextResponse.json(
    {
      query: q,
      filter: entityFilter,
      count: results.length,
      items: results,
    },
    {
      headers: {
        "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300",
      },
    }
  );
}
