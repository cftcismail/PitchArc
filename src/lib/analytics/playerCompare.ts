import { formatDistanceKm, formatFeeEur } from "@/lib/geo/formatters";
import type { PlayerJourney } from "@/types/studio";

export interface ComparisonMetricRow {
  key: string;
  label: string;
  leftValue: number;
  rightValue: number;
  leftDisplay: string;
  rightDisplay: string;
  winner: "left" | "right" | "tie";
}

export function getUniqueCountriesCount(journey: PlayerJourney): number {
  const countries = new Set<string>();
  for (const leg of journey.transfers) {
    if (leg.fromClub.country) countries.add(leg.fromClub.country);
    if (leg.toClub.country) countries.add(leg.toClub.country);
  }
  return countries.size;
}

export function getUniqueClubsCount(journey: PlayerJourney): number {
  const clubs = new Set<string>();
  for (const leg of journey.transfers) {
    clubs.add(leg.fromClub.id);
    clubs.add(leg.toClub.id);
  }
  return clubs.size;
}

export function getTotalTrophiesCount(journey: PlayerJourney): number {
  if (journey.trophies && journey.trophies.length > 0) {
    return journey.trophies.length;
  }
  return journey.transfers.reduce(
    (sum, leg) => sum + (leg.achievements?.length ?? 0),
    0
  );
}

function compareNumbers(left: number, right: number): "left" | "right" | "tie" {
  if (left === right) return "tie";
  return left > right ? "left" : "right";
}

export function buildPlayerComparison(
  left: PlayerJourney,
  right: PlayerJourney
): ComparisonMetricRow[] {
  const leftCountries = getUniqueCountriesCount(left);
  const rightCountries = getUniqueCountriesCount(right);
  const leftClubs = getUniqueClubsCount(left);
  const rightClubs = getUniqueClubsCount(right);
  const leftTrophies = getTotalTrophiesCount(left);
  const rightTrophies = getTotalTrophiesCount(right);

  const leftGoals = left.careerGoals ?? 0;
  const rightGoals = right.careerGoals ?? 0;
  const leftApps = left.careerApps ?? 0;
  const rightApps = right.careerApps ?? 0;
  const leftMv = left.marketValueEur ?? 0;
  const rightMv = right.marketValueEur ?? 0;

  return [
    {
      key: "marketValue",
      label: "Market Value",
      leftValue: leftMv,
      rightValue: rightMv,
      leftDisplay: left.marketValueEur != null ? formatFeeEur(left.marketValueEur) : "—",
      rightDisplay: right.marketValueEur != null ? formatFeeEur(right.marketValueEur) : "—",
      winner: compareNumbers(leftMv, rightMv),
    },
    {
      key: "totalFees",
      label: "Cumulative Transfer Fees",
      leftValue: left.totalFeesEur,
      rightValue: right.totalFeesEur,
      leftDisplay: formatFeeEur(left.totalFeesEur),
      rightDisplay: formatFeeEur(right.totalFeesEur),
      winner: compareNumbers(left.totalFeesEur, right.totalFeesEur),
    },
    {
      key: "distance",
      label: "Total Distance Traveled",
      leftValue: left.totalDistanceKm,
      rightValue: right.totalDistanceKm,
      leftDisplay: formatDistanceKm(left.totalDistanceKm),
      rightDisplay: formatDistanceKm(right.totalDistanceKm),
      winner: compareNumbers(left.totalDistanceKm, right.totalDistanceKm),
    },
    {
      key: "transfers",
      label: "Career Transfers",
      leftValue: left.transfers.length,
      rightValue: right.transfers.length,
      leftDisplay: `${left.transfers.length} moves`,
      rightDisplay: `${right.transfers.length} moves`,
      winner: compareNumbers(left.transfers.length, right.transfers.length),
    },
    {
      key: "clubsAndCountries",
      label: "Clubs & Countries",
      leftValue: leftClubs + leftCountries,
      rightValue: rightClubs + rightCountries,
      leftDisplay: `${leftClubs} clubs • ${leftCountries} countries`,
      rightDisplay: `${rightClubs} clubs • ${rightCountries} countries`,
      winner: compareNumbers(leftClubs + leftCountries, rightClubs + rightCountries),
    },
    {
      key: "goals",
      label: "Career Goals",
      leftValue: leftGoals,
      rightValue: rightGoals,
      leftDisplay: left.careerGoals != null ? `${leftGoals}` : "—",
      rightDisplay: right.careerGoals != null ? `${rightGoals}` : "—",
      winner: compareNumbers(leftGoals, rightGoals),
    },
    {
      key: "apps",
      label: "Career Appearances",
      leftValue: leftApps,
      rightValue: rightApps,
      leftDisplay: left.careerApps != null ? `${leftApps}` : "—",
      rightDisplay: right.careerApps != null ? `${rightApps}` : "—",
      winner: compareNumbers(leftApps, rightApps),
    },
    {
      key: "trophies",
      label: "Major Trophies",
      leftValue: leftTrophies,
      rightValue: rightTrophies,
      leftDisplay: `${leftTrophies}`,
      rightDisplay: `${rightTrophies}`,
      winner: compareNumbers(leftTrophies, rightTrophies),
    },
  ];
}
