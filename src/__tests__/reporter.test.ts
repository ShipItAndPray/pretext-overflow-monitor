import { describe, it, expect } from "vitest";
import { generateReport } from "../reporter";
import type { OverflowResult } from "../types";

const OK_RESULT: OverflowResult = {
  id: "hero-title",
  status: "ok",
  textWidth: 120,
  textHeight: 24,
  lineCount: 1,
  containerWidth: 200,
  containerHeight: 48,
  overflow: { horizontal: 0, vertical: 0, linesTruncated: 0 },
};

const OVERFLOW_W_RESULT: OverflowResult = {
  id: "nav-link",
  status: "overflow-width",
  textWidth: 250,
  textHeight: 24,
  lineCount: 1,
  containerWidth: 200,
  overflow: { horizontal: 50, vertical: 0, linesTruncated: 0 },
};

const OVERFLOW_H_RESULT: OverflowResult = {
  id: "card-body",
  status: "overflow-height",
  textWidth: 180,
  textHeight: 120,
  lineCount: 5,
  containerWidth: 200,
  containerHeight: 72,
  overflow: { horizontal: 0, vertical: 48, linesTruncated: 2 },
};

const TRUNCATED_RESULT: OverflowResult = {
  id: "tooltip",
  status: "truncated",
  textWidth: 180,
  textHeight: 72,
  lineCount: 3,
  containerWidth: 200,
  overflow: { horizontal: 0, vertical: 0, linesTruncated: 1 },
};

const ALL_RESULTS = [OK_RESULT, OVERFLOW_W_RESULT, OVERFLOW_H_RESULT, TRUNCATED_RESULT];

describe("generateReport", () => {
  describe("table format", () => {
    it("renders a table with all results", () => {
      const output = generateReport(ALL_RESULTS, "table");
      expect(output).toContain("Pretext Overflow Monitor");
      expect(output).toContain("hero-title");
      expect(output).toContain("nav-link");
      expect(output).toContain("card-body");
      expect(output).toContain("tooltip");
      expect(output).toContain("Pass: 1");
      expect(output).toContain("Fail: 3");
    });

    it("handles empty results", () => {
      const output = generateReport([], "table");
      expect(output).toBe("No checks to report.");
    });

    it("is the default format", () => {
      const output = generateReport([OK_RESULT]);
      expect(output).toContain("Pretext Overflow Monitor");
    });
  });

  describe("json format", () => {
    it("outputs valid JSON with summary", () => {
      const output = generateReport(ALL_RESULTS, "json");
      const parsed = JSON.parse(output);
      expect(parsed.summary).toEqual({
        total: 4,
        passing: 1,
        failing: 3,
      });
      expect(parsed.results).toHaveLength(4);
    });

    it("preserves all result fields", () => {
      const output = generateReport([OVERFLOW_W_RESULT], "json");
      const parsed = JSON.parse(output);
      const result = parsed.results[0];
      expect(result.id).toBe("nav-link");
      expect(result.status).toBe("overflow-width");
      expect(result.overflow.horizontal).toBe(50);
    });
  });

  describe("markdown format", () => {
    it("renders a markdown table", () => {
      const output = generateReport(ALL_RESULTS, "markdown");
      expect(output).toContain("## Pretext Overflow Report");
      expect(output).toContain("| ID |");
      expect(output).toContain("|----|");
      expect(output).toContain("**Total:** 4");
      expect(output).toContain("**Pass:** 1");
      expect(output).toContain("**Fail:** 3");
    });

    it("includes failing checks section when there are failures", () => {
      const output = generateReport([OVERFLOW_W_RESULT], "markdown");
      expect(output).toContain("### Failing Checks");
      expect(output).toContain("nav-link");
    });

    it("omits failing checks section when all pass", () => {
      const output = generateReport([OK_RESULT], "markdown");
      expect(output).not.toContain("### Failing Checks");
    });

    it("handles empty results", () => {
      const output = generateReport([], "markdown");
      expect(output).toBe("No checks to report.");
    });

    it("shows correct status labels", () => {
      const output = generateReport(ALL_RESULTS, "markdown");
      expect(output).toContain("PASS");
      expect(output).toContain("FAIL (width)");
      expect(output).toContain("FAIL (height)");
      expect(output).toContain("WARN (truncated)");
    });
  });
});
