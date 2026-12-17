import { describe, expect, it } from "vitest";
import {
  deriveClubColor,
  deriveClubShortCode,
  formatDistanceKm,
  formatFeeEur,
  formatFeeExact,
  formatTimeSeconds,
} from "./formatters";

describe("formatters", () => {
  it("formats transfer fees and types consistently", () => {
    expect(formatFeeEur(60_000_000, "TRANSFER")).toBe("€60M");
    expect(formatFeeEur(7_800_000, "TRANSFER")).toBe("€7.8M");
    expect(formatFeeEur(100_000, "TRANSFER")).toBe("€100K");
    expect(formatFeeEur(0, "FREE")).toBe("Free");
    expect(formatFeeEur(null, "LOAN")).toBe("Loan");
    expect(formatFeeEur(null, "TRANSFER")).toBe("Undisclosed");
    expect(formatFeeExact(60_000_000, "TRANSFER")).toBe("€60,000,000");
  });

  it("formats distance, timecode, and club short codes/colors", () => {
    expect(formatDistanceKm(3410.4)).toBe("3,410 km");
    expect(formatTimeSeconds(75)).toBe("1:15");
    expect(deriveClubShortCode("Manchester City FC")).toBe("MCI");
    expect(deriveClubShortCode("Galatasaray SK")).toBe("GAL");
    expect(deriveClubColor("Galatasaray SK")).toMatch(/^#[0-9A-F]{6}$/i);
  });
});
