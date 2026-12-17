import { NextRequest, NextResponse } from "next/server";
import * as turf from "@turf/turf";
import { getSupabaseClient } from "@/lib/db/supabase";
import { findSeedJourney } from "@/lib/data/seedPlayers";
import { fetchWikidataPlayerJourney } from "@/lib/services/wikidata";
import {
  resolveAndCacheClubMedia,
  resolveAndCachePlayerMedia,
} from "@/lib/services/sportsMedia";
import { fetchPlayerTransfersExternal } from "@/lib/services/footballApi";
import { geocodeClubLocation } from "@/lib/services/geocoder";
import {
  deriveClubColor,
  deriveClubShortCode,
  formatMonthYear,
} from "@/lib/geo/formatters";
import type {
  AchievementBadgeType,
  ClubNode,
  PlayerAchievement,
  PlayerJourney,
  TransferLeg,
  TransferType,
} from "@/types/studio";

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
}

function mapDbClub(row: DbClubRow): ClubNode {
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
    stadium: row.stadium,
    logoUrl: row.logo_url,
    stadiumImageUrl: row.stadium_image_url ?? null,
    latitude: row.latitude,
    longitude: row.longitude,
  };
}

async function enrichJourneyMedia(journey: PlayerJourney): Promise<PlayerJourney> {
  // 1. Resolve player portrait face if missing
  let photoUrl = journey.photoUrl ?? null;
  let bioSummary = journey.bioSummary ?? null;

  if (!photoUrl) {
    const media = await resolveAndCachePlayerMedia(journey.id, journey.fullName);
    photoUrl = media.photoUrl;
    if (!bioSummary && media.bio) bioSummary = media.bio;
  }

  // 2. Resolve missing club crests in parallel
  const uniqueMissingClubs = new Map<string, string>();
  for (const t of journey.transfers) {
    if (!t.fromClub.logoUrl) uniqueMissingClubs.set(t.fromClub.id, t.fromClub.name);
    if (!t.toClub.logoUrl) uniqueMissingClubs.set(t.toClub.id, t.toClub.name);
  }

  if (uniqueMissingClubs.size > 0) {
    const resolvedEntries = await Promise.all(
      Array.from(uniqueMissingClubs.entries()).map(async ([cid, cname]) => {
        const media = await resolveAndCacheClubMedia(cid, cname);
        return [cid, media] as const;
      })
    );
    const logoMap = new Map(resolvedEntries);
    journey = {
      ...journey,
      transfers: journey.transfers.map((t) => ({
        ...t,
        fromClub: {
          ...t.fromClub,
          logoUrl: t.fromClub.logoUrl || logoMap.get(t.fromClub.id)?.logoUrl || null,
        },
        toClub: {
          ...t.toClub,
          logoUrl: t.toClub.logoUrl || logoMap.get(t.toClub.id)?.logoUrl || null,
        },
      })),
    };
  }

  return {
    ...journey,
    photoUrl,
    bioSummary,
  };
}

async function persistJourneyToSupabase(journey: PlayerJourney): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase || journey.transfers.length === 0) return;

  try {
    const clubIdMap = new Map<string, string>();
    const allClubs: ClubNode[] = [];
    for (const t of journey.transfers) {
      allClubs.push(t.fromClub, t.toClub);
    }

    for (const c of allClubs) {
      if (clubIdMap.has(c.id)) continue;
      const { data: savedClubId } = await supabase.rpc("upsert_club_node", {
        p_id: c.id,
        p_external_api_id: c.externalApiId || null,
        p_wikidata_id: c.wikidataId || null,
        p_slug: c.slug || c.id,
        p_name: c.name,
        p_short_code: c.shortCode,
        p_primary_color: c.primaryColor,
        p_city: c.city,
        p_country: c.country,
        p_stadium: c.stadium || null,
        p_latitude: c.latitude,
        p_longitude: c.longitude,
      });
      clubIdMap.set(c.id, typeof savedClubId === "string" ? savedClubId : c.id);
    }

    const lastClubId = clubIdMap.get(journey.transfers[journey.transfers.length - 1].toClub.id);

    await supabase.rpc("upsert_player_journey", {
      p_player: {
        id: journey.id,
        external_api_id: journey.externalApiId || null,
        wikidata_id: journey.wikidataId || null,
        slug: journey.slug || journey.id,
        full_name: journey.fullName,
        position: journey.position || "Footballer",
        nationality: journey.nationality || null,
        current_club_id: lastClubId || null,
        market_value_eur: journey.marketValueEur ?? null,
        photo_url: journey.photoUrl || null,
        source: journey.source,
      },
      p_transfers: journey.transfers.map((t) => ({
        id: t.id,
        from_club_id: clubIdMap.get(t.fromClub.id) || t.fromClub.id,
        to_club_id: clubIdMap.get(t.toClub.id) || t.toClub.id,
        transfer_date: t.transferDate.slice(0, 10),
        display_date: t.displayDate,
        fee_eur: t.feeEur,
        transfer_type: t.transferType,
        distance_km: t.distanceKm,
        contract_note: t.contractNote || null,
        stats_note: t.statsNote || null,
      })),
    });
  } catch {
    // Non-fatal cache write error
  }
}

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const decodedId = decodeURIComponent(id).trim();
  const numericId = /^\d+$/.test(decodedId) ? Number.parseInt(decodedId, 10) : null;
  const cleanWikiQid = /^(wd-)?Q\d+$/i.test(decodedId)
    ? decodedId.replace(/^wd-/i, "").toUpperCase()
    : null;

  // 1. Cache-Aside: Check Supabase PostgreSQL first
  const supabase = getSupabaseClient();
  if (supabase) {
    try {
      let query = supabase
        .from("players")
        .select(
          `
          id, external_api_id, wikidata_id, slug, full_name, position, nationality,
          market_value_eur, photo_url, bio_summary, career_goals, career_apps, trophies_json,
          source, last_synced_at,
          current_club:clubs!players_current_club_id_fkey(name),
          achievements:player_achievements(id, club_id, transfer_id, title, metric_label, badge_type, year),
          transfers:transfers(
            id, transfer_date, display_date, fee_eur, transfer_type, distance_km, contract_note, stats_note,
            from_club:clubs!transfers_from_club_id_fkey(*),
            to_club:clubs!transfers_to_club_id_fkey(*)
          )
        `
        )
        .limit(1);

      if (numericId !== null) {
        query = query.eq("external_api_id", numericId);
      } else if (cleanWikiQid) {
        query = query.eq("wikidata_id", cleanWikiQid);
      } else {
        query = query.or(`id.eq.${decodedId},slug.eq.${decodedId}`);
      }

      const { data: rows } = await query;
      const playerRow = rows?.[0] as
        | {
            id: string;
            external_api_id: number | null;
            wikidata_id: string | null;
            slug: string;
            full_name: string;
            position: string | null;
            nationality: string | null;
            market_value_eur: number | null;
            photo_url: string | null;
            bio_summary: string | null;
            career_goals: number | null;
            career_apps: number | null;
            trophies_json: string[] | null;
            source: string;
            last_synced_at: string;
            current_club: { name: string } | { name: string }[] | null;
            achievements: Array<{
              id: string;
              club_id: string | null;
              transfer_id: string | null;
              title: string;
              metric_label: string;
              badge_type: string;
              year: number | null;
            }> | null;
            transfers: Array<{
              id: string;
              transfer_date: string;
              display_date: string;
              fee_eur: number | null;
              transfer_type: string;
              distance_km: number;
              contract_note: string | null;
              stats_note: string | null;
              from_club: DbClubRow | DbClubRow[];
              to_club: DbClubRow | DbClubRow[];
            }>;
          }
        | undefined;

      if (playerRow && playerRow.transfers && playerRow.transfers.length > 0) {
        const allAchievements: PlayerAchievement[] = (playerRow.achievements || []).map((a) => ({
          id: a.id,
          clubId: a.club_id,
          transferId: a.transfer_id,
          title: a.title,
          metricLabel: a.metric_label,
          badgeType: (a.badge_type as AchievementBadgeType) || "TROPHY",
          year: a.year,
        }));

        const sorted = [...playerRow.transfers].sort(
          (a, b) => new Date(a.transfer_date).getTime() - new Date(b.transfer_date).getTime()
        );

        const transfers: TransferLeg[] = sorted.map((t) => {
          const fromRow = Array.isArray(t.from_club) ? t.from_club[0] : t.from_club;
          const toRow = Array.isArray(t.to_club) ? t.to_club[0] : t.to_club;
          const fromClub = mapDbClub(fromRow);
          const toClub = mapDbClub(toRow);
          const distanceKm =
            t.distance_km > 0
              ? t.distance_km
              : Math.round(
                  turf.distance(
                    turf.point([fromClub.longitude, fromClub.latitude]),
                    turf.point([toClub.longitude, toClub.latitude]),
                    { units: "kilometers" }
                  )
                );

          const legAchievements = allAchievements.filter(
            (a) => a.transferId === t.id || (!a.transferId && a.clubId === toClub.id)
          );

          return {
            id: t.id,
            transferDate: t.transfer_date,
            displayDate: t.display_date || formatMonthYear(t.transfer_date),
            feeEur: t.fee_eur != null ? Number(t.fee_eur) : null,
            transferType: (t.transfer_type as TransferType) || "TRANSFER",
            fromClub,
            toClub,
            distanceKm,
            contractNote: t.contract_note,
            statsNote: t.stats_note,
            achievements: legAchievements,
          };
        });

        const currentClubObj = Array.isArray(playerRow.current_club)
          ? playerRow.current_club[0]
          : playerRow.current_club;

        const baseJourney: PlayerJourney = {
          id: playerRow.id,
          externalApiId: playerRow.external_api_id ?? 0,
          wikidataId: playerRow.wikidata_id,
          slug: playerRow.slug,
          fullName: playerRow.full_name,
          position: playerRow.position,
          nationality: playerRow.nationality,
          currentClub:
            currentClubObj?.name || transfers[transfers.length - 1]?.toClub.name || null,
          marketValueEur:
            playerRow.market_value_eur != null ? Number(playerRow.market_value_eur) : null,
          photoUrl: playerRow.photo_url,
          bioSummary: playerRow.bio_summary,
          careerGoals: playerRow.career_goals,
          careerApps: playerRow.career_apps,
          trophies: Array.isArray(playerRow.trophies_json) ? playerRow.trophies_json : [],
          achievements: allAchievements,
          totalDistanceKm: transfers.reduce((s, t) => s + t.distanceKm, 0),
          totalFeesEur: transfers.reduce((s, t) => s + (t.feeEur ?? 0), 0),
          lastSyncedAt: playerRow.last_synced_at,
          source: "database",
          transfers,
        };

        const enriched = await enrichJourneyMedia(baseJourney);
        return NextResponse.json(enriched, {
          headers: {
            "X-PitchArc-Cache": "SUPABASE-HIT",
            "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300",
          },
        });
      }
    } catch {
      // fall through
    }
  }

  // 2. Wikidata Live Auto-Sync (any footballer worldwide)
  if (cleanWikiQid) {
    const wikiJourney = await fetchWikidataPlayerJourney(cleanWikiQid);
    if (wikiJourney && wikiJourney.transfers.length > 0) {
      const enriched = await enrichJourneyMedia(wikiJourney);
      await persistJourneyToSupabase(enriched);
      return NextResponse.json(enriched, {
        headers: { "X-PitchArc-Cache": "WIKIDATA-SYNC" },
      });
    }
  }

  // 3. Built-in verified seed fallback
  const seedMatch = findSeedJourney(decodedId);
  if (seedMatch) {
    const enriched = await enrichJourneyMedia(seedMatch);
    return NextResponse.json(enriched, {
      headers: { "X-PitchArc-Cache": "SEED" },
    });
  }

  // 4. API-Football fallback if key is configured
  if (numericId !== null) {
    const external = await fetchPlayerTransfersExternal(numericId);
    if (external && external.transfers.length > 0) {
      const clubMap = new Map<number, ClubNode>();
      const resolveClub = async (raw: {
        externalApiId: number;
        name: string;
        logoUrl: string | null;
      }): Promise<ClubNode | null> => {
        if (clubMap.has(raw.externalApiId)) return clubMap.get(raw.externalApiId)!;
        const geo = await geocodeClubLocation(raw.name);
        if (!geo) return null;
        const node: ClubNode = {
          id: `ext-club-${raw.externalApiId}`,
          externalApiId: raw.externalApiId,
          slug: raw.name.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
          name: raw.name,
          shortCode: deriveClubShortCode(raw.name),
          primaryColor: deriveClubColor(raw.name),
          city: geo.city,
          country: geo.country,
          logoUrl: raw.logoUrl,
          latitude: geo.latitude,
          longitude: geo.longitude,
        };
        clubMap.set(raw.externalApiId, node);
        return node;
      };

      const transfers: TransferLeg[] = [];
      for (let i = 0; i < external.transfers.length; i++) {
        const item = external.transfers[i];
        const fromClub = await resolveClub(item.fromClub);
        const toClub = await resolveClub(item.toClub);
        if (!fromClub || !toClub) continue;
        const distanceKm = Math.round(
          turf.distance(
            turf.point([fromClub.longitude, fromClub.latitude]),
            turf.point([toClub.longitude, toClub.latitude]),
            { units: "kilometers" }
          )
        );
        transfers.push({
          id: `ext-tr-${numericId}-${i}`,
          transferDate: item.date,
          displayDate: formatMonthYear(item.date),
          feeEur: item.feeEur,
          transferType: item.type,
          fromClub,
          toClub,
          distanceKm,
        });
      }

      if (transfers.length > 0) {
        const journey: PlayerJourney = {
          id: `ext-${external.player.externalApiId}`,
          externalApiId: external.player.externalApiId,
          slug: external.player.fullName.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
          fullName: external.player.fullName,
          nationality: external.player.nationality ?? null,
          photoUrl: external.player.photoUrl ?? null,
          currentClub: transfers[transfers.length - 1].toClub.name,
          totalDistanceKm: transfers.reduce((s, t) => s + t.distanceKm, 0),
          totalFeesEur: transfers.reduce((s, t) => s + (t.feeEur ?? 0), 0),
          lastSyncedAt: new Date().toISOString(),
          source: "api-football",
          transfers,
        };
        const enriched = await enrichJourneyMedia(journey);
        await persistJourneyToSupabase(enriched);
        return NextResponse.json(enriched, {
          headers: { "X-PitchArc-Cache": "API-SYNC" },
        });
      }
    }
  }

  return NextResponse.json(
    {
      error: "Player journey not found",
      detail:
        "No transfer history was found for this player yet. Try searching another footballer or club.",
    },
    { status: 404 }
  );
}
