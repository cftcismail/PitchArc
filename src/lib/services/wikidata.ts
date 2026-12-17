import * as turf from "@turf/turf";
import { geocodeClubLocation } from "@/lib/services/geocoder";
import { fetchWithTimeout } from "@/lib/net/safeFetch";
import {
  deriveClubColor,
  deriveClubShortCode,
  formatMonthYear,
} from "@/lib/geo/formatters";
import type {
  CatalogSearchItem,
  ClubNode,
  PlayerJourney,
  SquadMember,
  TransferLeg,
} from "@/types/studio";

const WIKIDATA_API = "https://www.wikidata.org/w/api.php";
const WIKIDATA_SPARQL = "https://query.wikidata.org/sparql";

const USER_AGENT =
  process.env.NOMINATIM_USER_AGENT || "PitchArc/1.0 (https://pitcharc.io)";

function slugify(input: string): string {
  return input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function parseWktPoint(wkt: string | undefined): { lat: number; lng: number } | null {
  if (!wkt) return null;
  const match = wkt.match(/Point\(\s*([-.\d]+)\s+([-.\d]+)\s*\)/i);
  if (!match) return null;
  const lng = Number.parseFloat(match[1]);
  const lat = Number.parseFloat(match[2]);
  if (Number.isNaN(lat) || Number.isNaN(lng)) return null;
  return { lat, lng };
}

/**
 * Searches Wikidata globally (no API key required!) for football players and football clubs.
 */
export async function searchWikidataSports(
  query: string,
  entityFilter: "all" | "players" | "clubs" = "all"
): Promise<CatalogSearchItem[]> {
  const trimmed = query.trim();
  if (trimmed.length < 2) return [];

  const fetchLang = async (lang: "en" | "tr") => {
    const url = `${WIKIDATA_API}?action=wbsearchentities&search=${encodeURIComponent(
      trimmed
    )}&language=${lang}&format=json&limit=12&origin=*`;
    const res = await fetchWithTimeout(
      url,
      {
        headers: { "User-Agent": USER_AGENT, Accept: "application/json" },
        next: { revalidate: 3600 },
      },
      4500
    );
    if (!res.ok) return [];
    const data = (await res.json()) as {
      search?: Array<{ id: string; label?: string; description?: string }>;
    };
    return data.search || [];
  };

  try {
    const [enItems, trItems] = await Promise.all([fetchLang("en"), fetchLang("tr")]);
    const seenQids = new Set<string>();
    const combined = [...enItems, ...trItems].filter((it) => {
      if (seenQids.has(it.id)) return false;
      seenQids.add(it.id);
      return true;
    });

    const hits: CatalogSearchItem[] = [];
    for (const item of combined) {
      const desc = (item.description || "").toLowerCase();
      const label = item.label || item.id;

      // Skip season summary pages (e.g. "2023-24 Sakaryaspor season")
      if (/\b(season|sezonu)\b/i.test(label) || /\d{4}[–-]\d{2,4}/.test(label)) {
        continue;
      }

      const isPlayer =
        /\b(footballer|football player|soccer player|futbolcu|association football)\b/.test(desc) &&
        !/\b(club|team|stadium|league|season|kulübü|kulüp|takım)\b/.test(desc);
      const isClub =
        /\b(football club|soccer club|sports club|football team|athletic club|futbol kulübü|spor kulübü|futebol|fútbol|fußball|association football team)\b/.test(
          desc
        );

      if (isPlayer && (entityFilter === "all" || entityFilter === "players")) {
        hits.push({
          entityType: "player",
          id: `wd-${item.id}`,
          externalApiId: null,
          wikidataId: item.id,
          slug: slugify(label) || item.id.toLowerCase(),
          title: label,
          subtitle: item.description || "Footballer • Live Wikidata Sync",
          badgeCode: "WD",
          accentColor: "#C8FF00",
          country: "Global",
          transferCount: 0,
          marketValueEur: null,
          source: "wikidata",
        });
      } else if (isClub && (entityFilter === "all" || entityFilter === "clubs")) {
        hits.push({
          entityType: "club",
          id: `wd-${item.id}`,
          externalApiId: null,
          wikidataId: item.id,
          slug: slugify(label) || item.id.toLowerCase(),
          title: label,
          subtitle: item.description || "Football Club • Live Wikidata Sync",
          badgeCode: deriveClubShortCode(label),
          accentColor: deriveClubColor(label),
          country: "Global",
          transferCount: 0,
          marketValueEur: null,
          source: "wikidata",
        });
      }
    }

    return hits.slice(0, 12);
  } catch {
    return [];
  }
}

interface RawWikidataClubSpell {
  clubQid: string;
  clubName: string;
  startTime: string;
  country: string;
  coordWkt?: string;
  venueName?: string;
}

/**
 * Fetches a footballer's full career club history (P54 with P580 start dates & club coordinates)
 * from Wikidata SPARQL — 100% free, no API key required.
 */
export async function fetchWikidataPlayerJourney(
  wikidataQid: string
): Promise<PlayerJourney | null> {
  const qid = wikidataQid.replace(/^wd-/i, "").toUpperCase();
  if (!/^Q\d+$/.test(qid)) return null;

  const sparql = `
    SELECT DISTINCT ?playerLabel ?nationalityLabel ?positionLabel ?club ?clubLabel ?startTime ?countryLabel ?coord ?venueLabel WHERE {
      BIND(wd:${qid} AS ?player)
      ?player p:P54 ?stmt .
      ?stmt ps:P54 ?club .
      ?stmt pq:P580 ?startTime .
      ?club wdt:P31/wdt:P279* wd:Q476028 .
      FILTER NOT EXISTS { ?club wdt:P31/wdt:P279* wd:Q6979593 }
      OPTIONAL { ?player wdt:P27 ?nationality . }
      OPTIONAL { ?player wdt:P413 ?position . }
      OPTIONAL { ?club wdt:P17 ?country . }
      OPTIONAL {
        ?club wdt:P115 ?venue .
        OPTIONAL { ?venue wdt:P625 ?venueCoord . }
      }
      OPTIONAL { ?club wdt:P159/wdt:P625 ?hqCoord . }
      OPTIONAL { ?club wdt:P625 ?clubCoord . }
      BIND(COALESCE(?venueCoord, ?hqCoord, ?clubCoord) AS ?coord)
      SERVICE wikibase:label { bd:serviceParam wikibase:language "en,tr,es,fr,de,it". }
    }
    ORDER BY ASC(?startTime)
    LIMIT 25
  `;

  try {
    const res = await fetch(`${WIKIDATA_SPARQL}?format=json&query=${encodeURIComponent(sparql)}`, {
      headers: {
        "User-Agent": USER_AGENT,
        Accept: "application/sparql-results+json",
      },
      cache: "no-store",
    });
    if (!res.ok) return null;

    const json = (await res.json()) as {
      results?: {
        bindings?: Array<Record<string, { value: string }>>;
      };
    };

    const bindings = json.results?.bindings || [];
    if (bindings.length < 2) return null;

    const first = bindings[0];
    const fullName = first.playerLabel?.value || qid;
    const nationality = first.nationalityLabel?.value || null;
    const position = first.positionLabel?.value || "Footballer";

    // Deduplicate consecutive identical clubs while preserving chronological career spells
    const spells: RawWikidataClubSpell[] = [];
    for (const row of bindings) {
      const clubUri = row.club?.value || "";
      const clubQid = clubUri.split("/").pop() || "";
      const clubName = row.clubLabel?.value || "";
      const startTime = row.startTime?.value || "";
      if (!clubQid || !clubName || !startTime) continue;

      // Skip national youth teams / U19 / U21 if slipped through
      if (/\b(national|U-?1[5-9]|U-?2[0-3]|under-)\b/i.test(clubName)) continue;

      const prev = spells[spells.length - 1];
      if (prev && prev.clubQid === clubQid) continue;

      spells.push({
        clubQid,
        clubName,
        startTime: startTime.slice(0, 10),
        country: row.countryLabel?.value || "World",
        coordWkt: row.coord?.value,
        venueName: row.venueLabel?.value,
      });
    }

    if (spells.length < 2) return null;

    // Resolve coordinates (from Wikidata P625 first, Nominatim fallback if missing)
    const resolvedClubs: ClubNode[] = [];
    for (const spell of spells) {
      let coords = parseWktPoint(spell.coordWkt);
      let city = spell.clubName;
      let country = spell.country;

      if (!coords) {
        const geo = await geocodeClubLocation(spell.clubName, spell.country);
        if (geo) {
          coords = { lat: geo.latitude, lng: geo.longitude };
          city = geo.city;
          country = geo.country;
        }
      }

      if (!coords) continue;

      resolvedClubs.push({
        id: `wd-club-${spell.clubQid.toLowerCase()}`,
        externalApiId: Number.parseInt(spell.clubQid.replace(/\D/g, ""), 10) || 0,
        wikidataId: spell.clubQid,
        slug: slugify(spell.clubName) || spell.clubQid.toLowerCase(),
        name: spell.clubName,
        shortCode: deriveClubShortCode(spell.clubName),
        primaryColor: deriveClubColor(spell.clubName),
        city,
        country,
        stadium: spell.venueName || null,
        latitude: coords.lat,
        longitude: coords.lng,
      });
    }

    if (resolvedClubs.length < 2) return null;

    const transfers: TransferLeg[] = [];
    for (let i = 0; i < resolvedClubs.length - 1; i++) {
      const fromClub = resolvedClubs[i];
      const toClub = resolvedClubs[i + 1];
      const spellDate = spells[i + 1]?.startTime || "2020-07-01";
      const safeDate = /^\d{4}-\d{2}-\d{2}$/.test(spellDate)
        ? spellDate
        : `${spellDate.slice(0, 4)}-07-01`;

      const distanceKm = Math.round(
        turf.distance(
          turf.point([fromClub.longitude, fromClub.latitude]),
          turf.point([toClub.longitude, toClub.latitude]),
          { units: "kilometers" }
        )
      );

      transfers.push({
        id: `wd-tr-${qid.toLowerCase()}-${i}`,
        transferDate: safeDate,
        displayDate: formatMonthYear(safeDate),
        feeEur: null,
        transferType: "TRANSFER",
        fromClub,
        toClub,
        distanceKm,
        contractNote: "Wikidata Career Sync",
        statsNote: `${fromClub.name} → ${toClub.name}`,
      });
    }

    const bioSummary = await fetchWikipediaSummaryText(fullName);

    return {
      id: `wd-${qid.toLowerCase()}`,
      externalApiId: Number.parseInt(qid.replace(/\D/g, ""), 10) || 0,
      wikidataId: qid,
      slug: slugify(fullName) || qid.toLowerCase(),
      fullName,
      position,
      currentClub: resolvedClubs[resolvedClubs.length - 1].name,
      marketValueEur: null,
      nationality,
      photoUrl: null,
      bioSummary,
      totalDistanceKm: transfers.reduce((s, t) => s + t.distanceKm, 0),
      totalFeesEur: 0,
      lastSyncedAt: new Date().toISOString(),
      source: "wikidata",
      transfers,
    };
  } catch {
    return null;
  }
}

function toHttpsWikimediaThumb(uri: string | undefined, width: number = 180): string | null {
  if (!uri) return null;
  const secure = uri.replace(/^http:\/\//i, "https://");
  return secure.includes("?") ? `${secure}&width=${width}` : `${secure}?width=${width}`;
}

async function fetchWikipediaSummaryText(fullName: string): Promise<string | null> {
  try {
    const slug = encodeURIComponent(fullName.replace(/\s+/g, "_"));
    const res = await fetchWithTimeout(
      `https://en.wikipedia.org/api/rest_v1/page/summary/${slug}`,
      {
        headers: { "User-Agent": USER_AGENT },
        next: { revalidate: 86400 },
      },
      4000
    );
    if (!res.ok) return null;
    const json = (await res.json()) as { extract?: string };
    if (!json.extract) return null;
    return json.extract.split(/(?<=[.!?])\s+/).slice(0, 2).join(" ");
  } catch {
    return null;
  }
}

/**
 * Fetches full club metadata (name, stadium, country, coordinates, Wikimedia logo)
 * for ANY football club on Earth via its Wikidata QID.
 */
export async function fetchWikidataClubDetails(
  wikidataQid: string
): Promise<ClubNode | null> {
  const qid = wikidataQid.replace(/^wd-/i, "").toUpperCase();
  if (!/^Q\d+$/.test(qid)) return null;

  const sparql = `
    SELECT ?clubLabel ?countryLabel ?cityLabel ?venueLabel ?coord ?logo WHERE {
      BIND(wd:${qid} AS ?club)
      OPTIONAL { ?club wdt:P17 ?country . }
      OPTIONAL { ?club wdt:P159 ?city . }
      OPTIONAL {
        ?club wdt:P115 ?venue .
        OPTIONAL { ?venue wdt:P625 ?venueCoord . }
      }
      OPTIONAL { ?club wdt:P159/wdt:P625 ?hqCoord . }
      OPTIONAL { ?club wdt:P625 ?clubCoord . }
      OPTIONAL { ?club wdt:P154 ?logo . }
      BIND(COALESCE(?venueCoord, ?hqCoord, ?clubCoord) AS ?coord)
      SERVICE wikibase:label { bd:serviceParam wikibase:language "en,tr,es,fr,de,it". }
    }
    LIMIT 1
  `;

  try {
    const res = await fetch(`${WIKIDATA_SPARQL}?format=json&query=${encodeURIComponent(sparql)}`, {
      headers: {
        "User-Agent": USER_AGENT,
        Accept: "application/sparql-results+json",
      },
      next: { revalidate: 86400 },
    });
    if (!res.ok) return null;

    const json = (await res.json()) as {
      results?: { bindings?: Array<Record<string, { value: string }>> };
    };
    const row = json.results?.bindings?.[0];
    if (!row) return null;

    const name = row.clubLabel?.value || qid;
    const country = row.countryLabel?.value || "World";
    let city = row.cityLabel?.value || name;
    const stadium = row.venueLabel?.value || null;
    let coords = parseWktPoint(row.coord?.value);

    if (!coords) {
      const geo = await geocodeClubLocation(name, country);
      if (geo) {
        coords = { lat: geo.latitude, lng: geo.longitude };
        city = geo.city || city;
      }
    }

    if (!coords) {
      coords = { lat: 48.8566, lng: 2.3522 };
    }

    return {
      id: `wd-club-${qid.toLowerCase()}`,
      externalApiId: Number.parseInt(qid.replace(/\D/g, ""), 10) || 0,
      wikidataId: qid,
      slug: slugify(name) || qid.toLowerCase(),
      name,
      shortCode: deriveClubShortCode(name),
      primaryColor: deriveClubColor(name),
      city,
      country,
      stadium,
      logoUrl: toHttpsWikimediaThumb(row.logo?.value, 160),
      latitude: coords.lat,
      longitude: coords.lng,
    };
  } catch {
    return null;
  }
}

/**
 * Fetches the live current squad (active players with no end date P582)
 * for ANY football club worldwide via Wikidata SPARQL.
 */
export async function fetchWikidataClubSquad(
  wikidataQid: string
): Promise<SquadMember[]> {
  const qid = wikidataQid.replace(/^wd-/i, "").toUpperCase();
  if (!/^Q\d+$/.test(qid)) return [];

  const sparql = `
    SELECT DISTINCT ?p ?pLabel ?posLabel ?natLabel ?img WHERE {
      ?p p:P54 ?st .
      ?st ps:P54 wd:${qid} .
      ?st pq:P580 ?start .
      FILTER(YEAR(?start) >= 2021)
      FILTER NOT EXISTS { ?st pq:P582 ?end }
      OPTIONAL { ?p wdt:P413 ?pos . }
      OPTIONAL { ?p wdt:P27 ?nat . }
      OPTIONAL { ?p wdt:P18 ?img . }
      SERVICE wikibase:label { bd:serviceParam wikibase:language "en". }
    }
    LIMIT 65
  `;

  try {
    const res = await fetchWithTimeout(
      `${WIKIDATA_SPARQL}?format=json&query=${encodeURIComponent(sparql)}`,
      {
        headers: {
          "User-Agent": USER_AGENT,
          Accept: "application/sparql-results+json",
        },
        next: { revalidate: 21600 },
      },
      7500
    );
    if (!res.ok) return [];

    const json = (await res.json()) as {
      results?: { bindings?: Array<Record<string, { value: string }>> };
    };

    const byQid = new Map<string, SquadMember>();
    for (const row of json.results?.bindings || []) {
      const uri = row.p?.value || "";
      const playerQid = uri.split("/").pop() || "";
      const fullName = row.pLabel?.value || "";
      if (!playerQid || !fullName || /^Q\d+$/.test(fullName)) continue;

      const photoUrl = toHttpsWikimediaThumb(row.img?.value, 180);
      const posRaw = row.posLabel?.value || null;
      const position = posRaw
        ? posRaw.charAt(0).toUpperCase() + posRaw.slice(1)
        : null;
      const nationality = row.natLabel?.value || null;

      const existing = byQid.get(playerQid);
      if (!existing) {
        byQid.set(playerQid, {
          id: `wd-${playerQid.toLowerCase()}`,
          wikidataId: playerQid,
          fullName,
          position,
          nationality,
          photoUrl,
        });
      } else {
        if (!existing.photoUrl && photoUrl) existing.photoUrl = photoUrl;
        if (!existing.position && position) existing.position = position;
      }
    }

    // Sort players with real portraits first, then alphabetically
    return Array.from(byQid.values())
      .sort((a, b) => {
        if (Boolean(a.photoUrl) !== Boolean(b.photoUrl)) {
          return a.photoUrl ? -1 : 1;
        }
        return a.fullName.localeCompare(b.fullName);
      })
      .slice(0, 40);
  } catch {
    return [];
  }
}
