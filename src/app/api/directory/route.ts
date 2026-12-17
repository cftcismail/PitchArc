import { NextRequest, NextResponse } from "next/server";
import { getSupabaseClient } from "@/lib/db/supabase";
import type { CatalogSearchItem, DirectoryData } from "@/types/studio";

export async function GET(request: NextRequest) {
  const q = (request.nextUrl.searchParams.get("q") || "").trim();
  const leagueFilter = (request.nextUrl.searchParams.get("league") || "").trim();
  const supabase = getSupabaseClient();

  if (!supabase) {
    return NextResponse.json({ leagues: [], players: [], clubs: [] } satisfies DirectoryData);
  }

  const [leaguesRes, playersRes, clubsRes] = await Promise.all([
    supabase.from("leagues").select("id, name, country, short_code").order("name"),
    supabase.rpc("search_pitcharc_catalog", {
      search_query: q,
      entity_filter: "players",
      max_results: 60,
    }),
    supabase.rpc("search_pitcharc_catalog", {
      search_query: q,
      entity_filter: "clubs",
      max_results: 60,
    }),
  ]);

  const { data: clubLeagueRows } = await supabase
    .from("clubs")
    .select("id, league_id");

  const leagueCounts = new Map<string, number>();
  const clubToLeague = new Map<string, string>();
  for (const r of clubLeagueRows || []) {
    if (r.league_id) {
      leagueCounts.set(r.league_id, (leagueCounts.get(r.league_id) || 0) + 1);
      clubToLeague.set(r.id, r.league_id);
    }
  }

  const mapRow = (row: Record<string, unknown>): CatalogSearchItem => ({
    entityType: row.entity_type as "player" | "club",
    id: String(row.id),
    externalApiId: row.external_api_id != null ? Number(row.external_api_id) : null,
    wikidataId: row.wikidata_id ? String(row.wikidata_id) : null,
    slug: String(row.slug),
    title: String(row.title),
    subtitle: String(row.subtitle || ""),
    badgeCode: String(row.badge_code || "ARC"),
    accentColor: String(row.accent_color || "#C8FF00"),
    imageUrl: row.image_url ? String(row.image_url) : null,
    country: String(row.country || "World"),
    transferCount: Number(row.transfer_count || 0),
    marketValueEur: row.market_value_eur != null ? Number(row.market_value_eur) : null,
    source: (row.source as CatalogSearchItem["source"]) || "database",
  });

  const players = ((playersRes.data as Record<string, unknown>[]) || []).map(mapRow);
  let clubs = ((clubsRes.data as Record<string, unknown>[]) || []).map(mapRow);

  if (leagueFilter) {
    clubs = clubs.filter((c) => clubToLeague.get(c.id) === leagueFilter);
  }

  const leagues = (leaguesRes.data || [])
    .map((l) => ({
      id: l.id,
      name: l.name,
      country: l.country,
      shortCode: l.short_code,
      clubCount: leagueCounts.get(l.id) || 0,
    }))
    .filter((l) => l.clubCount > 0);

  return NextResponse.json(
    {
      leagues,
      players,
      clubs,
    } satisfies DirectoryData,
    {
      headers: {
        "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300",
      },
    }
  );
}
