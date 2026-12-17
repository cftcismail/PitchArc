import { NextRequest, NextResponse } from "next/server";
import { getSupabaseClient } from "@/lib/db/supabase";
import { fetchTeamSquadGlobal, resolveAndCacheClubMedia } from "@/lib/services/sportsMedia";
import {
  fetchWikidataClubDetails,
  fetchWikidataClubSquad,
  searchWikidataSports,
} from "@/lib/services/wikidata";
import { geocodeClubLocation } from "@/lib/services/geocoder";
import {
  deriveClubColor,
  deriveClubShortCode,
  formatMonthYear,
} from "@/lib/geo/formatters";
import type { ClubHubData, ClubNode, SquadMember, TransferLeg, TransferType } from "@/types/studio";

interface DbClubRow {
  id: string;
  external_api_id: number | null;
  wikidata_id: string | null;
  slug: string;
  name: string;
  short_code: string;
  primary_color: string;
  secondary_color: string | null;
  city: string;
  country: string;
  stadium: string | null;
  logo_url: string | null;
  stadium_image_url?: string | null;
  latitude: number;
  longitude: number;
  league?: { name: string } | { name: string }[] | null;
}

function mapClub(row: DbClubRow): ClubNode {
  const leagueObj = Array.isArray(row.league) ? row.league[0] : row.league;
  return {
    id: row.id,
    externalApiId: row.external_api_id ?? 0,
    wikidataId: row.wikidata_id,
    slug: row.slug,
    name: row.name,
    shortCode: row.short_code,
    primaryColor: row.primary_color,
    secondaryColor: row.secondary_color ?? undefined,
    city: row.city,
    country: row.country,
    leagueName: leagueObj?.name ?? null,
    stadium: row.stadium,
    logoUrl: row.logo_url,
    stadiumImageUrl: row.stadium_image_url ?? null,
    latitude: row.latitude,
    longitude: row.longitude,
  };
}

function mergeSquads(wikiSquad: SquadMember[], tsdbSquad: SquadMember[]): SquadMember[] {
  const byName = new Map<string, SquadMember>();

  // Start with Wikidata (has exact wikidataId for 1-click full career sync!)
  for (const m of wikiSquad) {
    const key = m.fullName.toLowerCase().trim();
    byName.set(key, m);
  }

  // Enrich with TheSportsDB cutouts & jersey numbers, and append any extra active players
  for (const m of tsdbSquad) {
    const key = m.fullName.toLowerCase().trim();
    const existing = byName.get(key);
    if (existing) {
      if (m.photoUrl) existing.photoUrl = m.photoUrl; // prefer HD cutout
      if (m.number) existing.number = m.number;
      if (!existing.position && m.position) existing.position = m.position;
    } else {
      byName.set(key, m);
    }
  }

  return Array.from(byName.values()).sort((a, b) => {
    if (Boolean(a.photoUrl) !== Boolean(b.photoUrl)) {
      return a.photoUrl ? -1 : 1;
    }
    return a.fullName.localeCompare(b.fullName);
  });
}

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const decodedId = decodeURIComponent(id).trim();
  const cleanWikiQid = /^(wd-)?Q\d+$/i.test(decodedId)
    ? decodedId.replace(/^wd-/i, "").toUpperCase()
    : null;
  const supabase = getSupabaseClient();

  let club: ClubNode | null = null;

  // 1. Check Supabase DB first
  if (supabase) {
    const { data: clubRows } = await supabase
      .from("clubs")
      .select("*, league:leagues(name)")
      .or(
        cleanWikiQid
          ? `id.eq.${decodedId},wikidata_id.eq.${cleanWikiQid}`
          : `id.eq.${decodedId},slug.eq.${decodedId}`
      )
      .limit(1);

    const clubRow = clubRows?.[0] as DbClubRow | undefined;
    if (clubRow) {
      club = mapClub(clubRow);
    }
  }

  // 2. Global Auto-Ingestion: If club is NOT in Supabase yet, resolve via Wikidata or name + Nominatim & save permanently!
  const rawNameQuery = decodedId.startsWith("name-")
    ? decodeURIComponent(decodedId.slice(5)).trim()
    : !cleanWikiQid && !decodedId.startsWith("club-")
      ? decodedId.replace(/-/g, " ").trim()
      : null;

  let resolvedWikiQid = cleanWikiQid;
  if (!club && !resolvedWikiQid && rawNameQuery) {
    // Check if Supabase already has it by case-insensitive name
    if (supabase) {
      const { data: byName } = await supabase
        .from("clubs")
        .select("*, league:leagues(name)")
        .ilike("name", `%${rawNameQuery}%`)
        .limit(1);
      if (byName && byName[0]) {
        club = mapClub(byName[0] as DbClubRow);
      }
    }

    // Try finding Wikidata QID for this club name so we get exact stadium coords + live Wikidata squad!
    if (!club) {
      const wikiMatches = await searchWikidataSports(rawNameQuery, "clubs");
      if (wikiMatches[0]?.wikidataId) {
        resolvedWikiQid = wikiMatches[0].wikidataId;
      }
    }
  }

  if (!club && resolvedWikiQid) {
    const wikiClub = await fetchWikidataClubDetails(resolvedWikiQid);
    if (wikiClub) {
      club = wikiClub;
    }
  }

  // Final fallback for any team name from World Leagues browser (e.g. lower division club)
  if (!club && rawNameQuery) {
    const [media, geo] = await Promise.all([
      resolveAndCacheClubMedia(`global-${rawNameQuery}`, rawNameQuery),
      geocodeClubLocation(rawNameQuery),
    ]);
    const slug = rawNameQuery
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");

    club = {
      id: `club-global-${slug}`,
      externalApiId: 0,
      wikidataId: resolvedWikiQid,
      slug,
      name: rawNameQuery,
      shortCode: deriveClubShortCode(rawNameQuery),
      primaryColor: deriveClubColor(rawNameQuery),
      city: geo?.city || rawNameQuery,
      country: geo?.country || "World",
      stadium: null,
      logoUrl: media.logoUrl,
      stadiumImageUrl: media.stadiumImageUrl,
      latitude: geo?.latitude ?? 41.0082,
      longitude: geo?.longitude ?? 28.9784,
    };
  }

  // Persist newly ingested global club into Supabase so next lookup is < 20ms!
  if (club && supabase && (club.id.startsWith("wd-club-") || club.id.startsWith("club-global-"))) {
    try {
      const { data: savedId } = await supabase.rpc("upsert_club_node", {
        p_id: club.id,
        p_external_api_id: null,
        p_wikidata_id: club.wikidataId || null,
        p_slug: club.slug || club.id,
        p_name: club.name,
        p_short_code: club.shortCode,
        p_primary_color: club.primaryColor,
        p_city: club.city,
        p_country: club.country,
        p_stadium: club.stadium || null,
        p_latitude: club.latitude,
        p_longitude: club.longitude,
      });
      if (typeof savedId === "string") {
        club.id = savedId;
      }
      if (club.logoUrl) {
        await supabase.rpc("cache_club_media", {
          p_club_id: club.id,
          p_logo_url: club.logoUrl,
          p_stadium_img: club.stadiumImageUrl || null,
        });
      }
    } catch {
      // non-fatal
    }
  }

  if (!club) {
    return NextResponse.json({ error: "Club not found" }, { status: 404 });
  }

  // 3. Resolve crest (if missing) + fetch live current squad from BOTH Wikidata SPARQL & TheSportsDB in parallel!
  const [clubMedia, wikiSquad, tsdbSquad] = await Promise.all([
    club.logoUrl
      ? Promise.resolve({ logoUrl: club.logoUrl, stadiumImageUrl: club.stadiumImageUrl ?? null })
      : resolveAndCacheClubMedia(club.id, club.name),
    club.wikidataId ? fetchWikidataClubSquad(club.wikidataId) : Promise.resolve([]),
    fetchTeamSquadGlobal(club.name),
  ]);

  if (clubMedia.logoUrl) club.logoUrl = clubMedia.logoUrl;
  if (clubMedia.stadiumImageUrl) club.stadiumImageUrl = clubMedia.stadiumImageUrl;
  const squad = mergeSquads(wikiSquad, tsdbSquad);

  // 4. Load recorded transfers in Supabase for this club
  const incoming: TransferLeg[] = [];
  const outgoing: TransferLeg[] = [];
  const playerMap = new Map<string, ClubHubData["players"][number]>();

  if (supabase) {
    const { data: transferRows } = await supabase
      .from("transfers")
      .select(
        `
        id, transfer_date, display_date, fee_eur, transfer_type, distance_km, contract_note, stats_note,
        player:players(id, slug, full_name, position, nationality, photo_url, market_value_eur),
        from_club:clubs!transfers_from_club_id_fkey(*),
        to_club:clubs!transfers_to_club_id_fkey(*)
      `
      )
      .or(`from_club_id.eq.${club.id},to_club_id.eq.${club.id}`)
      .order("transfer_date", { ascending: false });

    for (const row of (transferRows || []) as Array<{
      id: string;
      transfer_date: string;
      display_date: string;
      fee_eur: number | null;
      transfer_type: string;
      distance_km: number;
      contract_note: string | null;
      stats_note: string | null;
      player:
        | {
            id: string;
            slug: string;
            full_name: string;
            position: string | null;
            nationality: string | null;
            photo_url: string | null;
            market_value_eur: number | null;
          }
        | Array<{
            id: string;
            slug: string;
            full_name: string;
            position: string | null;
            nationality: string | null;
            photo_url: string | null;
            market_value_eur: number | null;
          }>;
      from_club: DbClubRow | DbClubRow[];
      to_club: DbClubRow | DbClubRow[];
    }>) {
      const playerObj = Array.isArray(row.player) ? row.player[0] : row.player;
      const fromRow = Array.isArray(row.from_club) ? row.from_club[0] : row.from_club;
      const toRow = Array.isArray(row.to_club) ? row.to_club[0] : row.to_club;
      if (!fromRow || !toRow) continue;

      if (playerObj && !playerMap.has(playerObj.id)) {
        playerMap.set(playerObj.id, {
          id: playerObj.id,
          slug: playerObj.slug,
          fullName: playerObj.full_name,
          position: playerObj.position,
          nationality: playerObj.nationality,
          photoUrl: playerObj.photo_url,
          marketValueEur:
            playerObj.market_value_eur != null ? Number(playerObj.market_value_eur) : null,
        });
      }

      const leg: TransferLeg = {
        id: row.id,
        transferDate: row.transfer_date,
        displayDate: row.display_date || formatMonthYear(row.transfer_date),
        feeEur: row.fee_eur != null ? Number(row.fee_eur) : null,
        transferType: (row.transfer_type as TransferType) || "TRANSFER",
        fromClub: mapClub(fromRow),
        toClub: mapClub(toRow),
        distanceKm: row.distance_km || 0,
        contractNote: row.contract_note,
        statsNote: row.stats_note,
        playerName: playerObj?.full_name,
        playerId: playerObj?.id,
      };

      if (toRow.id === club.id) {
        incoming.push(leg);
      } else {
        outgoing.push(leg);
      }
    }
  }

  const hub: ClubHubData = {
    club,
    incoming,
    outgoing,
    players: Array.from(playerMap.values()),
    squad,
    totalIncomingFeesEur: incoming.reduce((s, t) => s + (t.feeEur ?? 0), 0),
    totalOutgoingFeesEur: outgoing.reduce((s, t) => s + (t.feeEur ?? 0), 0),
    totalNetworkDistanceKm:
      incoming.reduce((s, t) => s + t.distanceKm, 0) +
      outgoing.reduce((s, t) => s + t.distanceKm, 0),
  };

  return NextResponse.json(hub, {
    headers: {
      "Cache-Control": "public, s-maxage=120, stale-while-revalidate=600",
    },
  });
}
