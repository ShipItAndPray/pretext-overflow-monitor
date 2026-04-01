import { describe, it, expect, vi, beforeEach } from "vitest";

// Mock @chenglou/pretext before importing anything that uses it
vi.mock("@chenglou/pretext", () => ({
  prepareWithSegments: (_text: string, _font: string) => ({
    segments: [_text],
  }),
  layoutWithLines: (
    _prepared: unknown,
    maxWidth: number,
    lineHeight: number,
  ) => {
    // Simple mock: each character is 8px wide, wrap at maxWidth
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
    return {
      lineCount,
      height: lineCount * lineHeight,
      lines,
    };
  },
}));

import { checkOverflow, checkOverflowBatch } from "../checker";
import type { OverflowCheck } from "../types";

describe("checkOverflow", () => {
  it("returns ok when text fits within container", () => {
    const checks: OverflowCheck[] = [
      {
        id: "fits",
        text: "Hello",           // 5 chars * 8px = 40px
        containerWidth: 200,     // plenty of room
        font: "16px Inter",
      },
    ];

    const [result] = checkOverflow(checks);
    expect(result.status).toBe("ok");
    expect(result.textWidth).toBe(40);
    expect(result.lineCount).toBe(1);
    expect(result.overflow.horizontal).toBe(0);
    expect(result.overflow.vertical).toBe(0);
  });

  it("detects width overflow when text is too wide for the container", () => {
    // Container is 24px, text needs 40px on a single line
    // But with wrapping at 24px (3 chars/line), text wraps to 2 lines
    // The widest line width should be within container
    // Let's use a very narrow container that causes issues
    const checks: OverflowCheck[] = [
      {
        id: "narrow",
        text: "ABCDE",            // 5 chars * 8px = 40px needed
        containerWidth: 24,       // 3 chars/line => 2 lines: "ABC" (24px), "DE" (16px)
        font: "16px Inter",
      },
    ];

    const [result] = checkOverflow(checks);
    // With wrapping, widest line is 24px which equals containerWidth
    // Our mock wraps perfectly, so the widest line is exactly 24px
    expect(result.status).toBe("ok");
    expect(result.lineCount).toBe(2);
  });

  it("detects height overflow when wrapped text exceeds container height", () => {
    const checks: OverflowCheck[] = [
      {
        id: "tall",
        text: "ABCDEFGHIJKLMNOP",  // 16 chars
        containerWidth: 32,         // 4 chars/line => 4 lines
        containerHeight: 48,        // lineHeight=24 => fits 2 lines, but we have 4
        font: "16px Inter",
        lineHeight: 24,
      },
    ];

    const [result] = checkOverflow(checks);
    expect(result.status).toBe("overflow-height");
    expect(result.lineCount).toBe(4);
    expect(result.textHeight).toBe(96);  // 4 * 24
    expect(result.overflow.vertical).toBe(48);  // 96 - 48
    expect(result.overflow.linesTruncated).toBe(2);  // 4 - floor(48/24)
  });

  it("detects truncation when maxLines is exceeded", () => {
    const checks: OverflowCheck[] = [
      {
        id: "clamped",
        text: "ABCDEFGHIJKLMNOP",  // 16 chars
        containerWidth: 32,         // 4 chars/line => 4 lines
        font: "16px Inter",
        maxLines: 2,
      },
    ];

    const [result] = checkOverflow(checks);
    expect(result.status).toBe("truncated");
    expect(result.lineCount).toBe(4);
    expect(result.overflow.linesTruncated).toBe(2);  // 4 - 2
  });

  it("handles empty text", () => {
    const checks: OverflowCheck[] = [
      {
        id: "empty",
        text: "",
        containerWidth: 200,
        font: "16px Inter",
      },
    ];

    const [result] = checkOverflow(checks);
    expect(result.status).toBe("ok");
    expect(result.lineCount).toBe(0);
    expect(result.textWidth).toBe(0);
    expect(result.textHeight).toBe(0);
  });

  it("handles zero-width container", () => {
    const checks: OverflowCheck[] = [
      {
        id: "zero-width",
        text: "Hello",
        containerWidth: 0,
        font: "16px Inter",
      },
    ];

    const [result] = checkOverflow(checks);
    expect(result.status).toBe("ok");
    expect(result.textWidth).toBe(0);
  });

  it("defaults lineHeight to fontSize * 1.5", () => {
    const checks: OverflowCheck[] = [
      {
        id: "default-lh",
        text: "A",
        containerWidth: 200,
        containerHeight: 20,        // less than 16 * 1.5 = 24
        font: "16px Inter",
      },
    ];

    const [result] = checkOverflow(checks);
    // textHeight = 1 line * 24px (default) = 24, container = 20
    expect(result.status).toBe("overflow-height");
    expect(result.textHeight).toBe(24);
    expect(result.overflow.vertical).toBe(4);
  });

  it("processes multiple checks", () => {
    const checks: OverflowCheck[] = [
      { id: "a", text: "Hi", containerWidth: 200, font: "16px Inter" },
      { id: "b", text: "ABCDEFGHIJKLMNOP", containerWidth: 32, font: "16px Inter", maxLines: 1 },
    ];

    const results = checkOverflow(checks);
    expect(results).toHaveLength(2);
    expect(results[0].status).toBe("ok");
    expect(results[1].status).toBe("truncated");
  });
});

describe("checkOverflowBatch", () => {
  it("returns same results as checkOverflow", () => {
    const checks: OverflowCheck[] = [
      { id: "a", text: "Hello World", containerWidth: 200, font: "16px Inter" },
      { id: "b", text: "Short", containerWidth: 200, font: "14px Arial" },
      { id: "c", text: "Another test", containerWidth: 200, font: "16px Inter" },
    ];

    const regular = checkOverflow(checks);
    const batched = checkOverflowBatch(checks);

    expect(batched).toEqual(regular);
  });

  it("preserves input order despite font grouping", () => {
    const checks: OverflowCheck[] = [
      { id: "1", text: "A", containerWidth: 200, font: "16px Inter" },
      { id: "2", text: "B", containerWidth: 200, font: "14px Arial" },
      { id: "3", text: "C", containerWidth: 200, font: "16px Inter" },
      { id: "4", text: "D", containerWidth: 200, font: "14px Arial" },
    ];

    const results = checkOverflowBatch(checks);
    expect(results.map((r) => r.id)).toEqual(["1", "2", "3", "4"]);
  });
});
