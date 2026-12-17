export type TransferType = "TRANSFER" | "LOAN" | "FREE" | "YOUTH";

export type AspectRatio = "9:16" | "16:9";

export type ExportQuality = "720p" | "1080p";

export type MapStyleId = "globe-3d" | "stadium-dark" | "tactical-minimal";

export type AchievementBadgeType = "TROPHY" | "RECORD" | "GOALS" | "AWARD";

export interface PlayerAchievement {
  id: string;
  clubId?: string | null;
  transferId?: string | null;
  title: string;
  metricLabel: string;
  badgeType: AchievementBadgeType;
  year?: number | null;
}

export interface ClubNode {
  id: string;
  externalApiId: number;
  wikidataId?: string | null;
  slug?: string;
  name: string;
  shortCode: string;
  primaryColor: string;
  secondaryColor?: string;
  city: string;
  country: string;
  leagueName?: string | null;
  stadium?: string | null;
  logoUrl?: string | null;
  stadiumImageUrl?: string | null;
  latitude: number;
  longitude: number;
}

export interface TransferLeg {
  id: string;
  transferDate: string;
  displayDate: string;
  feeEur: number | null;
  transferType: TransferType;
  fromClub: ClubNode;
  toClub: ClubNode;
  distanceKm: number;
  contractNote?: string | null;
  statsNote?: string | null;
  playerName?: string;
  playerId?: string;
  achievements?: PlayerAchievement[];
}

export interface PlayerSummary {
  id: string;
  externalApiId: number;
  wikidataId?: string | null;
  slug?: string;
  fullName: string;
  position?: string | null;
  currentClub?: string | null;
  marketValueEur?: number | null;
  nationality?: string | null;
  photoUrl?: string | null;
  source: "database" | "api-football" | "wikidata" | "demo";
}

export interface PlayerJourney extends PlayerSummary {
  bioSummary?: string | null;
  careerGoals?: number | null;
  careerApps?: number | null;
  trophies?: string[];
  achievements?: PlayerAchievement[];
  totalDistanceKm: number;
  totalFeesEur: number;
  lastSyncedAt: string;
  transfers: TransferLeg[];
}

export interface CatalogSearchItem {
  entityType: "player" | "club";
  id: string;
  externalApiId: number | null;
  wikidataId: string | null;
  slug: string;
  title: string;
  subtitle: string;
  badgeCode: string;
  accentColor: string;
  imageUrl?: string | null;
  country: string;
  transferCount: number;
  marketValueEur: number | null;
  source: "database" | "wikidata" | "api-football" | "demo";
}

export interface SquadMember {
  id: string;
  wikidataId?: string | null;
  fullName: string;
  position: string | null;
  nationality: string | null;
  photoUrl: string | null;
  birthDate?: string | null;
  number?: string | null;
}

export interface ClubHubData {
  club: ClubNode;
  incoming: TransferLeg[];
  outgoing: TransferLeg[];
  players: Array<{
    id: string;
    slug: string;
    fullName: string;
    position: string | null;
    nationality: string | null;
    photoUrl?: string | null;
    marketValueEur: number | null;
  }>;
  squad?: SquadMember[];
  totalIncomingFeesEur: number;
  totalOutgoingFeesEur: number;
  totalNetworkDistanceKm: number;
}

export interface DirectoryData {
  leagues: Array<{
    id: string;
    name: string;
    country: string;
    shortCode: string;
    clubCount: number;
  }>;
  players: CatalogSearchItem[];
  clubs: CatalogSearchItem[];
}

export interface ExportConfig {
  aspectRatio: AspectRatio;
  quality: ExportQuality;
  fps: 30 | 60;
  showWatermark: boolean;
  showFeeBadges: boolean;
  showSafeFrame: boolean;
  mapStyle: MapStyleId;
}
