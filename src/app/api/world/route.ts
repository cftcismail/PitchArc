import { NextRequest, NextResponse } from "next/server";
import { getSupabaseClient } from "@/lib/db/supabase";
import { fetchWithTimeout } from "@/lib/net/safeFetch";

const SPORTSDB = "https://www.thesportsdb.com/api/v1/json/123";

const LEAGUE_TO_SUPABASE_ID: Record<string, string> = {
  "turkish super lig": "lg-superlig",
  "english premier league": "lg-epl",
  "spanish la liga": "lg-laliga",
  "german bundesliga": "lg-bundesliga",
  "italian serie a": "lg-seriea",
  "french ligue 1": "lg-ligue1",
  "dutch eredivisie": "lg-eredivisie",
  "portuguese primeira liga": "lg-portugal",
  "saudi-arabian pro league": "lg-saudi",
  "american major league soccer": "lg-mls",
  "brazilian serie a": "lg-brazil",
  "argentinian primera division": "lg-argentina",
};

const PINNED_COUNTRIES = [
  "Turkey",
  "England",
  "Spain",
  "Germany",
  "Italy",
  "France",
  "Brazil",
  "Argentina",
  "Netherlands",
  "Portugal",
  "USA",
  "Saudi Arabia",
  "Japan",
  "Scotland",
  "Greece",
  "Belgium",
  "Mexico",
  "Croatia",
  "Poland",
  "Norway",
  "Sweden",
  "Switzerland",
  "Austria",
  "Denmark",
  "Czech Republic",
  "Ukraine",
  "Serbia",
  "Romania",
  "Hungary",
  "Egypt",
  "Morocco",
  "Nigeria",
  "South Korea",
  "Australia",
  "Colombia",
  "Uruguay",
  "Chile",
  "Russia",
  "Ireland",
  "Wales",
];

const FEATURED_COUNTRY_LEAGUES: Record<string, Array<{ id: string; name: string; division: number }>> = {
  Turkey: [{ id: "4339", name: "Turkish Super Lig", division: 1 }],
  England: [
    { id: "4328", name: "English Premier League", division: 1 },
    { id: "4329", name: "English League Championship", division: 2 },
    { id: "4396", name: "English League 1", division: 3 },
    { id: "4397", name: "English League 2", division: 4 },
  ],
  Spain: [
    { id: "4335", name: "Spanish La Liga", division: 1 },
    { id: "4400", name: "Spanish La Liga 2", division: 2 },
  ],
  Germany: [
    { id: "4331", name: "German Bundesliga", division: 1 },
    { id: "4399", name: "German 2. Bundesliga", division: 2 },
  ],
  Italy: [
    { id: "4332", name: "Italian Serie A", division: 1 },
    { id: "4394", name: "Italian Serie B", division: 2 },
  ],
  France: [
    { id: "4334", name: "French Ligue 1", division: 1 },
    { id: "4401", name: "French Ligue 2", division: 2 },
  ],
  Netherlands: [{ id: "4337", name: "Dutch Eredivisie", division: 1 }],
  Portugal: [{ id: "4344", name: "Portuguese Primeira Liga", division: 1 }],
  Brazil: [{ id: "4351", name: "Brazilian Serie A", division: 1 }],
  Argentina: [{ id: "4406", name: "Argentinian Primera Division", division: 1 }],
  USA: [{ id: "4346", name: "American Major League Soccer", division: 1 }],
  "Saudi Arabia": [{ id: "4668", name: "Saudi-Arabian Pro League", division: 1 }],
  Japan: [{ id: "4633", name: "Japanese J1 League", division: 1 }],
  Scotland: [{ id: "4330", name: "Scottish Premier League", division: 1 }],
  Greece: [{ id: "4336", name: "Greek Superleague Greece", division: 1 }],
  Belgium: [{ id: "4338", name: "Belgian Pro League", division: 1 }],
};

const CACHE_HEADERS = {
  "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
};

export async function GET(request: NextRequest) {
  const view = request.nextUrl.searchParams.get("view") || "countries";
  const country = (request.nextUrl.searchParams.get("country") || "").trim();
  const league = (request.nextUrl.searchParams.get("league") || "").trim();

  // 1. All 200+ Countries
  if (view === "countries") {
    try {
      const res = await fetch(`${SPORTSDB}/all_countries.php`, {
        next: { revalidate: 86400 },
      });
      if (!res.ok) throw new Error("Upstream error");
      const json = (await res.json()) as {
        countries?: Array<{ name_en: string }>;
      };
      const allNames = (json.countries || [])
        .map((c) => c.name_en)
        .filter(Boolean);

      const pinnedSet = new Set(PINNED_COUNTRIES);
      const sorted = [
        ...PINNED_COUNTRIES,
        ...allNames.filter((c) => !pinnedSet.has(c)).sort((a, b) => a.localeCompare(b)),
      ];

      return NextResponse.json({ countries: sorted }, { headers: CACHE_HEADERS });
    } catch {
      return NextResponse.json(
        { countries: PINNED_COUNTRIES },
        { headers: CACHE_HEADERS }
      );
    }
  }

  // 2. All Soccer Leagues in a Country
  if (view === "leagues" && country) {
    try {
      const res = await fetch(
        `${SPORTSDB}/search_all_leagues.php?c=${encodeURIComponent(country)}&s=Soccer`,
        { next: { revalidate: 43200 } }
      );
      if (!res.ok) {
        return NextResponse.json({ country, leagues: [] }, { headers: CACHE_HEADERS });
      }
      const json = (await res.json()) as {
        countries?: Array<{
          idLeague: string;
          strLeague: string;
          strLeagueAlternate?: string | null;
          intDivision?: string | null;
          strBadge?: string | null;
          strGender?: string | null;
          strCurrentSeason?: string | null;
        }> | null;
      };

      const apiLeagues = (json.countries || []).map((l) => ({
        id: l.idLeague,
        name: l.strLeague,
        alternateName: l.strLeagueAlternate || null,
        division: Number.parseInt(l.intDivision || "99", 10) || 99,
        badgeUrl: l.strBadge || null,
        gender: l.strGender || "Male",
        season: l.strCurrentSeason || null,
      }));

      const seenNames = new Set(apiLeagues.map((l) => l.name.toLowerCase()));
      const featured = (FEATURED_COUNTRY_LEAGUES[country] || [])
        .filter((f) => !seenNames.has(f.name.toLowerCase()))
        .map((f) => ({
          id: f.id,
          name: f.name,
          alternateName: null,
          division: f.division,
          badgeUrl: null,
          gender: "Male",
          season: "2026-2027",
        }));

      const leagues = [...featured, ...apiLeagues].sort(
        (a, b) => a.division - b.division || a.name.localeCompare(b.name)
      );

      return NextResponse.json({ country, leagues }, { headers: CACHE_HEADERS });
    } catch {
      return NextResponse.json({ country, leagues: [] }, { headers: CACHE_HEADERS });
    }
  }

  // 3. All Teams in a League (merges Supabase cached clubs + TheSportsDB to bypass 10-team free cap!)
  if (view === "teams" && league) {
    try {
      const supabase = getSupabaseClient();
      const mappedLeagueId = LEAGUE_TO_SUPABASE_ID[league.toLowerCase()];

      const [tsdbRes, dbClubsRes] = await Promise.all([
        fetchWithTimeout(
          `${SPORTSDB}/search_all_teams.php?l=${encodeURIComponent(league)}`,
          { next: { revalidate: 43200 } },
          6000
        ).catch(() => null),
        supabase && mappedLeagueId
          ? supabase
              .from("clubs")
              .select("id, external_api_id, name, short_code, logo_url, stadium, city, country")
              .eq("league_id", mappedLeagueId)
              .order("name")
          : Promise.resolve({ data: null }),
      ]);

      const merged = new Map<
        string,
        {
          id: string;
          externalApiId: number | null;
          name: string;
          shortCode: string;
          logoUrl: string | null;
          stadium: string | null;
          city: string;
          country: string;
          league: string;
          foundedYear: string | null;
        }
      >();

      // Supabase clubs first (verified crests & coordinates!)
      for (const c of dbClubsRes.data || []) {
        merged.set(c.name.toLowerCase().trim(), {
          id: c.id,
          externalApiId: c.external_api_id ?? null,
          name: c.name,
          shortCode: c.short_code,
          logoUrl: c.logo_url,
          stadium: c.stadium,
          city: c.city,
          country: c.country,
          league,
          foundedYear: null,
        });
      }

      if (tsdbRes && tsdbRes.ok) {
        const json = (await tsdbRes.json()) as {
          teams?: Array<{
            idTeam: string;
            idAPIfootball?: string | null;
            strTeam: string;
            strTeamShort?: string | null;
            strBadge?: string | null;
            strLogo?: string | null;
            strStadium?: string | null;
            strLocation?: string | null;
            strCountry?: string | null;
            strLeague?: string | null;
            intFormedYear?: string | null;
          }> | null;
        };

        for (const t of json.teams || []) {
          const key = t.strTeam.toLowerCase().trim();
          const alreadyExists = Array.from(merged.keys()).some(
            (k) => k === key || k.includes(key) || key.includes(k)
          );
          if (alreadyExists) continue;

          const apiId = t.idAPIfootball ? Number.parseInt(t.idAPIfootball, 10) : null;
          const logoUrl =
            t.strBadge ||
            t.strLogo ||
            (apiId && !Number.isNaN(apiId)
              ? `https://media.api-sports.io/football/teams/${apiId}.png`
              : null);

          merged.set(key, {
            id: `tsdb-team-${t.idTeam}`,
            externalApiId: apiId && !Number.isNaN(apiId) ? apiId : null,
            name: t.strTeam,
            shortCode: (t.strTeamShort || t.strTeam.slice(0, 3)).toUpperCase().slice(0, 3),
            logoUrl,
            stadium: t.strStadium || null,
            city: t.strLocation || t.strCountry || "",
            country: t.strCountry || "",
            league: t.strLeague || league,
            foundedYear: t.intFormedYear || null,
          });
        }
      }

      const teams = Array.from(merged.values()).sort((a, b) =>
        a.name.localeCompare(b.name)
      );

      return NextResponse.json({ league, teams }, { headers: CACHE_HEADERS });
    } catch {
      return NextResponse.json({ league, teams: [] }, { headers: CACHE_HEADERS });
    }
  }

  return NextResponse.json(
    { error: "Provide view=countries, view=leagues&country=..., or view=teams&league=..." },
    { status: 400 }
  );
}
