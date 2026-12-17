import * as turf from "@turf/turf";
import type { ClubNode, PlayerJourney, PlayerSummary, TransferLeg } from "@/types/studio";

const CLUBS: Record<string, ClubNode> = {
  bryne: {
    id: "club-bryne",
    externalApiId: 2150,
    name: "Bryne FK",
    shortCode: "BRY",
    primaryColor: "#E11D48",
    secondaryColor: "#FFFFFF",
    city: "Bryne",
    country: "Norway",
    stadium: "Bryne Stadion",
    latitude: 58.7358,
    longitude: 5.6476,
  },
  molde: {
    id: "club-molde",
    externalApiId: 329,
    name: "Molde FK",
    shortCode: "MOL",
    primaryColor: "#1D4ED8",
    secondaryColor: "#FFFFFF",
    city: "Molde",
    country: "Norway",
    stadium: "Aker Stadion",
    latitude: 62.7375,
    longitude: 7.1591,
  },
  salzburg: {
    id: "club-salzburg",
    externalApiId: 571,
    name: "Red Bull Salzburg",
    shortCode: "RBS",
    primaryColor: "#DC2626",
    secondaryColor: "#F8FAFC",
    city: "Salzburg",
    country: "Austria",
    stadium: "Red Bull Arena",
    latitude: 47.8161,
    longitude: 12.9983,
  },
  dortmund: {
    id: "club-dortmund",
    externalApiId: 165,
    name: "Borussia Dortmund",
    shortCode: "BVB",
    primaryColor: "#FDE100",
    secondaryColor: "#0F172A",
    city: "Dortmund",
    country: "Germany",
    stadium: "Signal Iduna Park",
    latitude: 51.4926,
    longitude: 7.4519,
  },
  mancity: {
    id: "club-mancity",
    externalApiId: 50,
    name: "Manchester City",
    shortCode: "MCI",
    primaryColor: "#6CABDD",
    secondaryColor: "#1C2C5B",
    city: "Manchester",
    country: "UK",
    stadium: "Etihad Stadium",
    latitude: 53.4831,
    longitude: -2.2004,
  },
  sporting: {
    id: "club-sporting",
    externalApiId: 228,
    name: "Sporting CP",
    shortCode: "SCP",
    primaryColor: "#008751",
    secondaryColor: "#FFFFFF",
    city: "Lisbon",
    country: "Portugal",
    stadium: "Estádio José Alvalade",
    latitude: 38.7612,
    longitude: -9.1608,
  },
  manutd: {
    id: "club-manutd",
    externalApiId: 33,
    name: "Manchester United",
    shortCode: "MUN",
    primaryColor: "#DA291C",
    secondaryColor: "#FBE122",
    city: "Manchester",
    country: "UK",
    stadium: "Old Trafford",
    latitude: 53.4631,
    longitude: -2.2913,
  },
  realmadrid: {
    id: "club-realmadrid",
    externalApiId: 541,
    name: "Real Madrid",
    shortCode: "RMA",
    primaryColor: "#F8FAFC",
    secondaryColor: "#FEBE10",
    city: "Madrid",
    country: "Spain",
    stadium: "Santiago Bernabéu",
    latitude: 40.4531,
    longitude: -3.6883,
  },
  juventus: {
    id: "club-juventus",
    externalApiId: 496,
    name: "Juventus",
    shortCode: "JUV",
    primaryColor: "#E2E8F0",
    secondaryColor: "#0F172A",
    city: "Turin",
    country: "Italy",
    stadium: "Allianz Stadium",
    latitude: 45.1096,
    longitude: 7.6413,
  },
  alnassr: {
    id: "club-alnassr",
    externalApiId: 2939,
    name: "Al-Nassr",
    shortCode: "ALN",
    primaryColor: "#FACC15",
    secondaryColor: "#1D4ED8",
    city: "Riyadh",
    country: "Saudi Arabia",
    stadium: "Al-Awwal Park",
    latitude: 24.7294,
    longitude: 46.6236,
  },
  newells: {
    id: "club-newells",
    externalApiId: 457,
    name: "Newell's Old Boys",
    shortCode: "NOB",
    primaryColor: "#C8102E",
    secondaryColor: "#111827",
    city: "Rosario",
    country: "Argentina",
    stadium: "Estadio Marcelo Bielsa",
    latitude: -32.9559,
    longitude: -60.6615,
  },
  barcelona: {
    id: "club-barcelona",
    externalApiId: 529,
    name: "FC Barcelona",
    shortCode: "BAR",
    primaryColor: "#004D98",
    secondaryColor: "#A50044",
    city: "Barcelona",
    country: "Spain",
    stadium: "Spotify Camp Nou",
    latitude: 41.3809,
    longitude: 2.1228,
  },
  psg: {
    id: "club-psg",
    externalApiId: 85,
    name: "Paris Saint-Germain",
    shortCode: "PSG",
    primaryColor: "#004170",
    secondaryColor: "#DA291C",
    city: "Paris",
    country: "France",
    stadium: "Parc des Princes",
    latitude: 48.8414,
    longitude: 2.253,
  },
  intermiami: {
    id: "club-intermiami",
    externalApiId: 9568,
    name: "Inter Miami CF",
    shortCode: "MIA",
    primaryColor: "#F472B6",
    secondaryColor: "#111827",
    city: "Miami",
    country: "USA",
    stadium: "Chase Stadium",
    latitude: 26.1931,
    longitude: -80.1612,
  },
  malmo: {
    id: "club-malmo",
    externalApiId: 375,
    name: "Malmö FF",
    shortCode: "MFF",
    primaryColor: "#38BDF8",
    secondaryColor: "#FFFFFF",
    city: "Malmö",
    country: "Sweden",
    stadium: "Eleda Stadion",
    latitude: 55.5831,
    longitude: 12.9877,
  },
  ajax: {
    id: "club-ajax",
    externalApiId: 194,
    name: "AFC Ajax",
    shortCode: "AJX",
    primaryColor: "#EF4444",
    secondaryColor: "#FFFFFF",
    city: "Amsterdam",
    country: "Netherlands",
    stadium: "Johan Cruyff Arena",
    latitude: 52.3144,
    longitude: 4.9419,
  },
  inter: {
    id: "club-inter",
    externalApiId: 505,
    name: "Inter Milan",
    shortCode: "INT",
    primaryColor: "#2563EB",
    secondaryColor: "#0F172A",
    city: "Milan",
    country: "Italy",
    stadium: "San Siro",
    latitude: 45.4781,
    longitude: 9.124,
  },
  acmilan: {
    id: "club-acmilan",
    externalApiId: 489,
    name: "AC Milan",
    shortCode: "ACM",
    primaryColor: "#DC2626",
    secondaryColor: "#0F172A",
    city: "Milan",
    country: "Italy",
    stadium: "San Siro",
    latitude: 45.4781,
    longitude: 9.124,
  },
  lagalaxy: {
    id: "club-lagalaxy",
    externalApiId: 1605,
    name: "LA Galaxy",
    shortCode: "LAG",
    primaryColor: "#00245D",
    secondaryColor: "#FFD200",
    city: "Los Angeles",
    country: "USA",
    stadium: "Dignity Health Park",
    latitude: 33.8644,
    longitude: -118.2611,
  },
  genclerbirligi: {
    id: "club-genclerbirligi",
    externalApiId: 3570,
    name: "Gençlerbirliği",
    shortCode: "GEN",
    primaryColor: "#DC2626",
    secondaryColor: "#111827",
    city: "Ankara",
    country: "Turkey",
    stadium: "Eryaman Stadium",
    latitude: 39.9616,
    longitude: 32.6331,
  },
  fenerbahce: {
    id: "club-fenerbahce",
    externalApiId: 611,
    name: "Fenerbahçe SK",
    shortCode: "FEN",
    primaryColor: "#FACC15",
    secondaryColor: "#1E3A8A",
    city: "Istanbul",
    country: "Turkey",
    stadium: "Şükrü Saracoğlu",
    latitude: 40.9877,
    longitude: 29.0369,
  },
};

function makeLeg(
  id: string,
  fromClub: ClubNode,
  toClub: ClubNode,
  transferDate: string,
  displayDate: string,
  feeEur: number | null,
  transferType: TransferLeg["transferType"],
  contractNote?: string,
  statsNote?: string
): TransferLeg {
  const km = turf.distance(
    turf.point([fromClub.longitude, fromClub.latitude]),
    turf.point([toClub.longitude, toClub.latitude]),
    { units: "kilometers" }
  );
  return {
    id,
    fromClub,
    toClub,
    transferDate,
    displayDate,
    feeEur,
    transferType,
    distanceKm: Math.round(km),
    contractNote,
    statsNote,
  };
}

function buildJourney(
  meta: Omit<PlayerJourney, "totalDistanceKm" | "totalFeesEur" | "lastSyncedAt" | "source">,
  transfers: TransferLeg[]
): PlayerJourney {
  const totalDistanceKm = transfers.reduce((acc, t) => acc + t.distanceKm, 0);
  const totalFeesEur = transfers.reduce((acc, t) => acc + (t.feeEur ?? 0), 0);
  return {
    ...meta,
    transfers,
    totalDistanceKm,
    totalFeesEur,
    lastSyncedAt: new Date().toISOString(),
    source: "demo",
  };
}

export const SEED_JOURNEYS: PlayerJourney[] = [
  buildJourney(
    {
      id: "player-haaland",
      externalApiId: 1100,
      fullName: "Erling Haaland",
      position: "Striker",
      currentClub: "Manchester City",
      marketValueEur: 180_000_000,
      nationality: "Norway",
      photoUrl: null,
      transfers: [],
    },
    [
      makeLeg(
        "t-haa-1",
        CLUBS.bryne,
        CLUBS.molde,
        "2017-02-01",
        "Feb 2017",
        100_000,
        "TRANSFER",
        "First Pro Move",
        "20 goals in 50 apps for Molde FK"
      ),
      makeLeg(
        "t-haa-2",
        CLUBS.molde,
        CLUBS.salzburg,
        "2019-01-01",
        "Jan 2019",
        8_000_000,
        "TRANSFER",
        "5-Year Contract",
        "29 goals in 27 apps • UCL debut hat-trick"
      ),
      makeLeg(
        "t-haa-3",
        CLUBS.salzburg,
        CLUBS.dortmund,
        "2020-01-01",
        "Jan 2020",
        20_000_000,
        "TRANSFER",
        "Release Clause",
        "86 goals in 89 apps for BVB"
      ),
      makeLeg(
        "t-haa-4",
        CLUBS.dortmund,
        CLUBS.mancity,
        "2022-07-01",
        "Jul 2022",
        60_000_000,
        "TRANSFER",
        "5-Year Contract",
        "Treble winner • 36 PL goals in debut season"
      ),
    ]
  ),
  buildJourney(
    {
      id: "player-ronaldo",
      externalApiId: 874,
      fullName: "Cristiano Ronaldo",
      position: "Forward",
      currentClub: "Al-Nassr",
      marketValueEur: 15_000_000,
      nationality: "Portugal",
      photoUrl: null,
      transfers: [],
    },
    [
      makeLeg(
        "t-cr7-1",
        CLUBS.sporting,
        CLUBS.manutd,
        "2003-08-12",
        "Aug 2003",
        19_000_000,
        "TRANSFER",
        "5-Year Contract",
        "1st Ballon d'Or • 3x Premier League"
      ),
      makeLeg(
        "t-cr7-2",
        CLUBS.manutd,
        CLUBS.realmadrid,
        "2009-07-01",
        "Jul 2009",
        94_000_000,
        "TRANSFER",
        "World Record Fee",
        "450 goals in 438 apps • 4x UCL"
      ),
      makeLeg(
        "t-cr7-3",
        CLUBS.realmadrid,
        CLUBS.juventus,
        "2018-07-10",
        "Jul 2018",
        117_000_000,
        "TRANSFER",
        "4-Year Contract",
        "101 goals in 134 apps • 2x Serie A"
      ),
      makeLeg(
        "t-cr7-4",
        CLUBS.juventus,
        CLUBS.manutd,
        "2021-08-31",
        "Aug 2021",
        17_000_000,
        "TRANSFER",
        "Old Trafford Return",
        "27 goals in 54 apps across return spell"
      ),
      makeLeg(
        "t-cr7-5",
        CLUBS.manutd,
        CLUBS.alnassr,
        "2023-01-01",
        "Jan 2023",
        0,
        "FREE",
        "Free Transfer",
        "Saudi Pro League Golden Boot record"
      ),
    ]
  ),
  buildJourney(
    {
      id: "player-messi",
      externalApiId: 154,
      fullName: "Lionel Messi",
      position: "Forward",
      currentClub: "Inter Miami CF",
      marketValueEur: 25_000_000,
      nationality: "Argentina",
      photoUrl: null,
      transfers: [],
    },
    [
      makeLeg(
        "t-lm10-1",
        CLUBS.newells,
        CLUBS.barcelona,
        "2000-09-17",
        "Sep 2000",
        0,
        "YOUTH",
        "La Masia Academy",
        "672 goals in 778 apps • 10x La Liga • 4x UCL"
      ),
      makeLeg(
        "t-lm10-2",
        CLUBS.barcelona,
        CLUBS.psg,
        "2021-08-10",
        "Aug 2021",
        0,
        "FREE",
        "2-Year Contract",
        "32 goals & 35 assists • 2x Ligue 1"
      ),
      makeLeg(
        "t-lm10-3",
        CLUBS.psg,
        CLUBS.intermiami,
        "2023-07-15",
        "Jul 2023",
        0,
        "FREE",
        "MLS Landmark Move",
        "Leagues Cup & Supporters' Shield winner"
      ),
    ]
  ),
  buildJourney(
    {
      id: "player-zlatan",
      externalApiId: 35845,
      fullName: "Zlatan Ibrahimović",
      position: "Striker",
      currentClub: "AC Milan (Ret.)",
      marketValueEur: null,
      nationality: "Sweden",
      photoUrl: null,
      transfers: [],
    },
    [
      makeLeg(
        "t-zla-1",
        CLUBS.malmo,
        CLUBS.ajax,
        "2001-07-01",
        "Jul 2001",
        7_800_000,
        "TRANSFER",
        "Eredivisie Breakthrough",
        "48 goals in 110 apps for Ajax"
      ),
      makeLeg(
        "t-zla-2",
        CLUBS.ajax,
        CLUBS.juventus,
        "2004-08-31",
        "Aug 2004",
        16_000_000,
        "TRANSFER",
        "Serie A Arrival",
        "26 goals in 92 apps in Turin"
      ),
      makeLeg(
        "t-zla-3",
        CLUBS.juventus,
        CLUBS.inter,
        "2006-08-10",
        "Aug 2006",
        24_800_000,
        "TRANSFER",
        "3x Scudetto",
        "66 goals in 117 apps for Inter"
      ),
      makeLeg(
        "t-zla-4",
        CLUBS.inter,
        CLUBS.barcelona,
        "2009-07-27",
        "Jul 2009",
        69_500_000,
        "TRANSFER",
        "Blockbuster Swap",
        "22 goals in 46 apps • La Liga winner"
      ),
      makeLeg(
        "t-zla-5",
        CLUBS.barcelona,
        CLUBS.acmilan,
        "2010-08-28",
        "Aug 2010",
        24_000_000,
        "LOAN",
        "Loan + Buy Option",
        "56 goals in 85 apps • Serie A MVP"
      ),
      makeLeg(
        "t-zla-6",
        CLUBS.acmilan,
        CLUBS.psg,
        "2012-07-18",
        "Jul 2012",
        21_000_000,
        "TRANSFER",
        "Paris Icon",
        "156 goals in 180 apps • 4x Ligue 1"
      ),
      makeLeg(
        "t-zla-7",
        CLUBS.psg,
        CLUBS.manutd,
        "2016-07-01",
        "Jul 2016",
        0,
        "FREE",
        "Free Transfer",
        "29 goals • Europa League winner"
      ),
      makeLeg(
        "t-zla-8",
        CLUBS.manutd,
        CLUBS.lagalaxy,
        "2018-03-23",
        "Mar 2018",
        0,
        "FREE",
        "Hollywood Chapter",
        "53 goals in 58 MLS appearances"
      ),
      makeLeg(
        "t-zla-9",
        CLUBS.lagalaxy,
        CLUBS.acmilan,
        "2020-01-02",
        "Jan 2020",
        0,
        "FREE",
        "Iconic Return",
        "Led AC Milan to 2022 Scudetto"
      ),
    ]
  ),
  buildJourney(
    {
      id: "player-arda",
      externalApiId: 309500,
      fullName: "Arda Güler",
      position: "Attacking Midfielder",
      currentClub: "Real Madrid",
      marketValueEur: 45_000_000,
      nationality: "Turkey",
      photoUrl: null,
      transfers: [],
    },
    [
      makeLeg(
        "t-ag-1",
        CLUBS.genclerbirligi,
        CLUBS.fenerbahce,
        "2019-02-20",
        "Feb 2019",
        0,
        "YOUTH",
        "Youth Academy Move",
        "51 senior apps • Turkish Cup winner"
      ),
      makeLeg(
        "t-ag-2",
        CLUBS.fenerbahce,
        CLUBS.realmadrid,
        "2023-07-06",
        "Jul 2023",
        20_000_000,
        "TRANSFER",
        "6-Year Contract",
        "La Liga & UEFA Champions League winner"
      ),
    ]
  ),
];

export function searchSeedPlayers(query: string): PlayerSummary[] {
  const normalized = query.trim().toLowerCase();
  const list = normalized
    ? SEED_JOURNEYS.filter(
        (p) =>
          p.fullName.toLowerCase().includes(normalized) ||
          (p.currentClub && p.currentClub.toLowerCase().includes(normalized)) ||
          (p.nationality && p.nationality.toLowerCase().includes(normalized)) ||
          p.transfers.some(
            (t) =>
              t.fromClub.name.toLowerCase().includes(normalized) ||
              t.toClub.name.toLowerCase().includes(normalized)
          )
      )
    : SEED_JOURNEYS;

  return list.map((p) => ({
    id: p.id,
    externalApiId: p.externalApiId,
    fullName: p.fullName,
    position: p.position,
    currentClub: p.currentClub,
    marketValueEur: p.marketValueEur,
    nationality: p.nationality,
    photoUrl: p.photoUrl,
    source: "demo",
  }));
}

export function findSeedJourney(idOrExternalId: string): PlayerJourney | null {
  const lower = idOrExternalId.toLowerCase();
  return (
    SEED_JOURNEYS.find(
      (p) =>
        p.id.toLowerCase() === lower ||
        String(p.externalApiId) === idOrExternalId ||
        p.fullName.toLowerCase().replace(/\s+/g, "-") === lower
    ) ?? null
  );
}
