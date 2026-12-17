import type { TransferType } from "@/types/studio";

export function formatFeeEur(feeEur: number | null | undefined, type?: TransferType): string {
  if (type === "LOAN") return "Loan";
  if (type === "YOUTH") return "Youth";
  if (feeEur === 0 || type === "FREE") return "Free";
  if (feeEur == null) return "Undisclosed";
  if (feeEur >= 1_000_000) {
    const millions = feeEur / 1_000_000;
    return `€${millions % 1 === 0 ? millions.toFixed(0) : millions.toFixed(1)}M`;
  }
  if (feeEur >= 1_000) {
    return `€${Math.round(feeEur / 1_000)}K`;
  }
  return `€${feeEur.toLocaleString("en-US")}`;
}

export function formatFeeExact(feeEur: number | null | undefined, type?: TransferType): string {
  if (type === "LOAN") return "Loan Deal";
  if (type === "YOUTH") return "Youth Promotion";
  if (feeEur === 0 || type === "FREE") return "Free Transfer";
  if (feeEur == null) return "Undisclosed Fee";
  return `€${feeEur.toLocaleString("en-US")}`;
}

export function formatDistanceKm(km: number): string {
  return `${Math.round(km).toLocaleString("en-US")} km`;
}

export function formatMonthYear(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return isoDate;
  return date.toLocaleDateString("en-US", { month: "short", year: "numeric" });
}

export function formatTimeSeconds(seconds: number): string {
  const clamped = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

const CLUB_COLOR_PALETTE = [
  "#6CABDD",
  "#FDE100",
  "#DA291C",
  "#004D98",
  "#FEBE10",
  "#008751",
  "#EF0107",
  "#034694",
  "#FFED00",
  "#00529F",
  "#C8102E",
  "#1D428A",
];

export function deriveClubShortCode(name: string): string {
  const clean = name
    .replace(/\b(FC|CF|AC|AS|SS|SC|SK|FK|IF|BK|CD|UD|RB|TSG|SV|VfB|VfL)\b/gi, "")
    .trim();
  const words = clean.split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    return (words[0][0] + words[1].slice(0, 2)).toUpperCase();
  }
  return (clean || name).replace(/[^A-Za-z]/g, "").slice(0, 3).toUpperCase() || "CLB";
}

export function deriveClubColor(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  }
  return CLUB_COLOR_PALETTE[hash % CLUB_COLOR_PALETTE.length];
}
