import { describe, it, expect, vi } from "vitest";

// Mock @chenglou/pretext
vi.mock("@chenglou/pretext", () => ({
  prepareWithSegments: (_text: string, _font: string) => ({
    segments: [_text],
  }),
  layoutWithLines: (
    _prepared: unknown,
    maxWidth: number,
    lineHeight: number,
  ) => {
    const text = (_prepared as { segments: string[] }).segments[0];
    const charWidth = 8;
    const charsPerLine = Math.max(1, Math.floor(maxWidth / charWidth));
    const lineCount = text.length > 0 ? Math.ceil(text.length / charsPerLine) : 0;
    const lines = [];
    for (let i = 0; i < lineCount; i++) {
      const segment = text.slice(i * charsPerLine, (i + 1) * charsPerLine);
      lines.push({
        text: segment,
        width: segment.length * charWidth,
        start: { segmentIndex: 0, graphemeIndex: i * charsPerLine },
        end: {
          segmentIndex: 0,
          graphemeIndex: Math.min((i + 1) * charsPerLine, text.length),
        },
      });
    }
    return { lineCount, height: lineCount * lineHeight, lines };
  },
}));

import { checkLocaleOverflow } from "../locale-checker";
import type { LocaleCheck } from "../types";

describe("checkLocaleOverflow", () => {
  it("checks all locales plus default", () => {
    const checks: LocaleCheck[] = [
      {
        id: "save-btn",
        text: "Save",                        // 4 chars = 32px
        containerWidth: 80,                   // fits 10 chars
        font: "14px Inter",
        translations: {
          de: "Speichern",                    // 9 chars = 72px (fits)
          fr: "Enregistrer",                  // 11 chars = 88px (overflows!)
          ja: "Save",                         // 4 chars = 32px (fits)
        },
      },
    ];

    const [result] = checkLocaleOverflow(checks);
    expect(result.id).toBe("save-btn");
    expect(result.results).toHaveLength(4); // default + 3 locales
    expect(result.results[0].locale).toBe("default");
    expect(result.results[0].status).toBe("ok");

    // French should overflow (11 chars at 8px = 88px > 80px container)
    // Actually with wrapping: 10 chars/line, 11 chars => 2 lines
    // Line 1: 10 chars = 80px, Line 2: 1 char = 8px
    // Widest line = 80px which equals container, so no width overflow
    // But it wraps to 2 lines which might trigger truncation if maxLines set
    const frResult = result.results.find((r) => r.locale === "fr");
    expect(frResult).toBeDefined();
    expect(frResult!.lineCount).toBe(2); // wraps to 2 lines
  });

  it("filters to specific locales when provided", () => {
    const checks: LocaleCheck[] = [
      {
        id: "btn",
        text: "OK",
        containerWidth: 200,
        font: "14px Inter",
        translations: {
          de: "OK",
          fr: "OK",
          ja: "OK",
          ko: "OK",
        },
      },
    ];

    const [result] = checkLocaleOverflow(checks, ["de", "fr"]);
    // Should have default + de + fr = 3 results (ja and ko filtered out)
    expect(result.results).toHaveLength(3);
    const locales = result.results.map((r) => r.locale);
    expect(locales).toContain("default");
    expect(locales).toContain("de");
    expect(locales).toContain("fr");
    expect(locales).not.toContain("ja");
    expect(locales).not.toContain("ko");
  });

  it("reports failing locales", () => {
    const checks: LocaleCheck[] = [
      {
        id: "title",
        text: "Hi",                          // 2 chars = 16px
        containerWidth: 40,                   // 5 chars/line
        containerHeight: 21,                  // fits 1 line at lh=21
        font: "14px Inter",
        lineHeight: 21,
        translations: {
          de: "Willkommen auf unserer Plattform",  // 32 chars, wraps many lines => overflow-height
          fr: "Bonjour",                            // 7 chars => 2 lines => overflow-height
        },
      },
    ];

    const [result] = checkLocaleOverflow(checks);
    expect(result.failingLocales.length).toBeGreaterThan(0);
    expect(result.failingLocales).toContain("de");
    expect(result.failingLocales).toContain("fr");
    expect(result.failingLocales).not.toContain("default");
  });

  it("handles multiple checks", () => {
    const checks: LocaleCheck[] = [
      {
        id: "a",
        text: "A",
        containerWidth: 200,
        font: "14px Inter",
        translations: { de: "A" },
      },
      {
        id: "b",
        text: "B",
        containerWidth: 200,
        font: "14px Inter",
        translations: { de: "B" },
      },
    ];

    const results = checkLocaleOverflow(checks);
    expect(results).toHaveLength(2);
    expect(results[0].id).toBe("a");
    expect(results[1].id).toBe("b");
  });
});
