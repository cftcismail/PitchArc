import { getSupabaseAdminClient } from "@/lib/db/supabase";
import { fetchWithTimeout } from "@/lib/net/safeFetch";
import type { SquadMember } from "@/types/studio";

const SPORTSDB_BASE = "https://www.thesportsdb.com/api/v1/json/123";

const playerMediaCache = new Map<string, { photoUrl: string | null; bio: string | null }>();
const clubMediaCache = new Map<string, { logoUrl: string | null; stadiumImageUrl: string | null }>();
const squadCache = new Map<string, SquadMember[]>();

function normalizeSearchName(name: string): string {
  return name
    .replace(/\b(SK|JK|FK|CF|FC|AC|AS|SS|SC|AFC|SSC|LOSC|GNK|KRC|VfL|VfB|RB|UC|CR|SL|ACF|BC)\b/gi, "")
    .replace(/\s+/g, " ")
    .trim();
}

async function fetchWikipediaThumbnail(title: string): Promise<string | null> {
  try {
    const slug = encodeURIComponent(title.replace(/\s+/g, "_"));
    const res = await fetchWithTimeout(
      `https://en.wikipedia.org/api/rest_v1/page/summary/${slug}`,
      {
        headers: { "User-Agent": "PitchArc/1.0 (https://pitcharc.io)" },
        next: { revalidate: 86400 },
      },
      4500
    );
    if (!res.ok) return null;
    const json = (await res.json()) as {
      thumbnail?: { source?: string };
    };
    return json.thumbnail?.source || null;
  } catch {
    return null;
  }
}

/**
 * Fetches real player face portrait (cutout/thumb) & bio from TheSportsDB (v123)
 * with Wikipedia thumbnail fallback, and persists it into Supabase via cache_player_media RPC.
 */
export async function resolveAndCachePlayerMedia(
  playerId: string,
  fullName: string
): Promise<{ photoUrl: string | null; bio: string | null }> {
  const key = fullName.toLowerCase();
  if (playerMediaCache.has(key)) {
    return playerMediaCache.get(key)!;
  }

  let photoUrl: string | null = null;
  let bio: string | null = null;

  try {
    const res = await fetchWithTimeout(
      `${SPORTSDB_BASE}/searchplayers.php?p=${encodeURIComponent(fullName)}`,
      { next: { revalidate: 86400 } },
      5000
    );
    if (res.ok) {
      const json = (await res.json()) as {
        player?: Array<{
          strSport?: string;
          strCutout?: string | null;
          strThumb?: string | null;
          strRender?: string | null;
          strDescriptionEN?: string | null;
        }> | null;
      };

      const match = (json.player || []).find(
        (p) => !p.strSport || p.strSport.toLowerCase() === "soccer"
      );

      photoUrl = match?.strCutout || match?.strThumb || match?.strRender || null;
      bio = match?.strDescriptionEN
        ? match.strDescriptionEN.split(/(?<=[.!?])\s+/).slice(0, 2).join(" ")
        : null;
    }
  } catch {
    // fall through to Wikipedia fallback
  }

  if (!photoUrl) {
    photoUrl = await fetchWikipediaThumbnail(fullName);
  }

  const result = { photoUrl, bio };
  if (photoUrl) {
    playerMediaCache.set(key, result);
    const supabase = getSupabaseAdminClient();
    if (supabase) {
      try {
        await supabase.rpc("cache_player_media", {
          p_player_id: playerId,
          p_photo_url: photoUrl,
          p_bio: bio,
        });
      } catch {
        // non-fatal
      }
    }
  }

  return result;
}

/**
 * Fetches real club crest/logo & stadium image from TheSportsDB (v123)
 * and caches it permanently into Supabase via cache_club_media RPC.
 */
export async function resolveAndCacheClubMedia(
  clubId: string,
  clubName: string
): Promise<{ logoUrl: string | null; stadiumImageUrl: string | null }> {
  const key = clubName.toLowerCase();
  if (clubMediaCache.has(key)) {
    return clubMediaCache.get(key)!;
  }

  const query = normalizeSearchName(clubName) || clubName;
  let logoUrl: string | null = null;
  let stadiumImageUrl: string | null = null;

  try {
    const res = await fetchWithTimeout(
      `${SPORTSDB_BASE}/searchteams.php?t=${encodeURIComponent(query)}`,
      { next: { revalidate: 86400 } },
      5000
    );
    if (res.ok) {
      const json = (await res.json()) as {
        teams?: Array<{
          strSport?: string;
          strBadge?: string | null;
          strLogo?: string | null;
          strStadiumThumb?: string | null;
        }> | null;
      };

      const match = (json.teams || []).find(
        (t) => !t.strSport || t.strSport.toLowerCase() === "soccer"
      );

      logoUrl = match?.strBadge || match?.strLogo || null;
      stadiumImageUrl = match?.strStadiumThumb || null;
    }
  } catch {
    // ignore
  }

  const result = { logoUrl, stadiumImageUrl };
  if (logoUrl) {
    clubMediaCache.set(key, result);
    const supabase = getSupabaseAdminClient();
    if (supabase) {
      try {
        await supabase.rpc("cache_club_media", {
          p_club_id: clubId,
          p_logo_url: logoUrl,
          p_stadium_img: stadiumImageUrl,
        });
      } catch {
        // non-fatal
      }
    }
  }

  return result;
}

/**
 * Fetches the full active squad (all players + real faces + positions) for ANY football team
 * worldwide via TheSportsDB free API (v123).
 */
export async function fetchTeamSquadGlobal(clubName: string): Promise<SquadMember[]> {
  const query = normalizeSearchName(clubName) || clubName;
  const key = query.toLowerCase();
  if (squadCache.has(key)) {
    return squadCache.get(key)!;
  }

  try {
    const res = await fetchWithTimeout(
      `${SPORTSDB_BASE}/searchplayers.php?t=${encodeURIComponent(query)}`,
      { next: { revalidate: 43200 } },
      5500
    );
    if (!res.ok) return [];

    const json = (await res.json()) as {
      player?: Array<{
        idPlayer: string;
        strPlayer: string;
        strPosition?: string | null;
        strNationality?: string | null;
        strCutout?: string | null;
        strThumb?: string | null;
        dateBorn?: string | null;
        strNumber?: string | null;
        strSport?: string | null;
      }> | null;
    };

    const members: SquadMember[] = (json.player || [])
      .filter((p) => !p.strSport || p.strSport.toLowerCase() === "soccer")
      .map((p) => ({
        id: `tsdb-${p.idPlayer}`,
        fullName: p.strPlayer,
        position: p.strPosition || null,
        nationality: p.strNationality || null,
        photoUrl: p.strCutout || p.strThumb || null,
        birthDate: p.dateBorn || null,
        number: p.strNumber || null,
      }));

    if (members.length > 0) {
      squadCache.set(key, members);
    }
    return members;
  } catch {
    return [];
  }
}
