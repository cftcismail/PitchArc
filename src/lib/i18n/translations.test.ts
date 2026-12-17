import { describe, expect, it } from "vitest";
import {
  SUPPORTED_LANGUAGES,
  TRANSLATIONS,
  getTranslations,
} from "./translations";

describe("i18n translations", () => {
  it("provides exactly 10 supported world languages", () => {
    expect(SUPPORTED_LANGUAGES).toHaveLength(10);
    for (const lang of SUPPORTED_LANGUAGES) {
      const dict = getTranslations(lang.code);
      expect(dict).toBeDefined();
      expect(dict.videoEditor.length).toBeGreaterThan(0);
      expect(dict.searchPlaceholder.length).toBeGreaterThan(0);
    }
  });

  it("has complete translation dictionaries for all 10 codes", () => {
    expect(Object.keys(TRANSLATIONS)).toHaveLength(10);
  });
});
