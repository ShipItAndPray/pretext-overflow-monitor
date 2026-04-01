import { prepareWithSegments, layoutWithLines } from "@chenglou/pretext";
import type { OverflowCheck, OverflowResult } from "./types";

/**
 * Parse the font-size from a CSS font shorthand string.
 * Handles patterns like "16px Inter", "bold 14px/1.2 Arial", "700 18px Helvetica".
 */
function parseFontSize(font: string): number {
  const match = font.match(/(\d+(?:\.\d+)?)\s*px/i);
  return match ? parseFloat(match[1]) : 16;
}

/**
 * Resolve the effective line height for a check.
 * Uses the explicit lineHeight if provided, otherwise fontSize * 1.5.
 */
function resolveLineHeight(check: OverflowCheck): number {
  if (check.lineHeight != null && check.lineHeight > 0) {
    return check.lineHeight;
  }
  return parseFontSize(check.font) * 1.5;
}

/**
 * Measure a single text against container constraints using Pretext.
 * Returns the full OverflowResult.
 */
function measureCheck(check: OverflowCheck): OverflowResult {
  const lineHeight = resolveLineHeight(check);

  if (!check.text || check.containerWidth <= 0) {
    return {
      id: check.id,
      status: "ok",
      textWidth: 0,
      textHeight: 0,
      lineCount: 0,
      containerWidth: check.containerWidth,
      containerHeight: check.containerHeight,
      overflow: { horizontal: 0, vertical: 0, linesTruncated: 0 },
    };
  }

  const prepared = prepareWithSegments(check.text, check.font);
  const result = layoutWithLines(prepared, check.containerWidth, lineHeight);

  const lines = result.lines;
  const lineCount = lines.length;
  const textWidth = lines.reduce(
    (max: number, line: { width: number }) => Math.max(max, line.width),
    0,
  );
  const textHeight = lineCount * lineHeight;

  // Determine overflow
  const horizontal = Math.max(0, textWidth - check.containerWidth);

  let vertical = 0;
  let linesTruncated = 0;

  // Height-based overflow
  if (check.containerHeight != null && check.containerHeight > 0) {
    vertical = Math.max(0, textHeight - check.containerHeight);
    if (vertical > 0) {
      const visibleLines = Math.floor(check.containerHeight / lineHeight);
      linesTruncated = Math.max(0, lineCount - visibleLines);
    }
  }

  // maxLines-based truncation
  if (check.maxLines != null && check.maxLines > 0 && lineCount > check.maxLines) {
    const truncatedByClamp = lineCount - check.maxLines;
    linesTruncated = Math.max(linesTruncated, truncatedByClamp);
  }

  // Determine status
  let status: OverflowResult["status"];
  if (horizontal > 0) {
    status = "overflow-width";
  } else if (vertical > 0) {
    status = "overflow-height";
  } else if (linesTruncated > 0) {
    status = "truncated";
  } else {
    status = "ok";
  }

  return {
    id: check.id,
    status,
    textWidth: Math.ceil(textWidth),
    textHeight: Math.ceil(textHeight),
    lineCount,
    containerWidth: check.containerWidth,
    containerHeight: check.containerHeight,
    overflow: {
      horizontal: Math.ceil(horizontal),
      vertical: Math.ceil(vertical),
      linesTruncated,
    },
  };
}

/**
 * Check a list of overflow constraints.
 * Each check is independently measured.
 */
export function checkOverflow(checks: OverflowCheck[]): OverflowResult[] {
  return checks.map(measureCheck);
}

/**
 * Batch-optimized version of checkOverflow.
 *
 * Groups checks by font to share the Pretext `prepareWithSegments` cache
 * across checks that use the same font, reducing redundant glyph metric
 * lookups. The results are returned in the same order as the input.
 */
export function checkOverflowBatch(checks: OverflowCheck[]): OverflowResult[] {
  // Group by font for cache locality
  const byFont = new Map<string, { index: number; check: OverflowCheck }[]>();

  for (let i = 0; i < checks.length; i++) {
    const check = checks[i];
    const group = byFont.get(check.font);
    if (group) {
      group.push({ index: i, check });
    } else {
      byFont.set(check.font, [{ index: i, check }]);
    }
  }

  const results = new Array<OverflowResult>(checks.length);

  for (const group of byFont.values()) {
    // Process all checks in this font group sequentially.
    // Pretext internally caches prepare results per font, so processing
    // same-font checks together maximizes cache hits.
    for (const { index, check } of group) {
      results[index] = measureCheck(check);
    }
  }

  return results;
}
