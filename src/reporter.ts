import type { OverflowResult, ReportFormat } from "./types";

// ---------- ANSI helpers ----------

const RESET = "\x1b[0m";
const BOLD = "\x1b[1m";
const RED = "\x1b[31m";
const GREEN = "\x1b[32m";
const YELLOW = "\x1b[33m";
const CYAN = "\x1b[36m";
const DIM = "\x1b[2m";

function colorStatus(status: OverflowResult["status"]): string {
  switch (status) {
    case "ok":
      return `${GREEN}OK${RESET}`;
    case "overflow-width":
      return `${RED}OVERFLOW-W${RESET}`;
    case "overflow-height":
      return `${RED}OVERFLOW-H${RESET}`;
    case "truncated":
      return `${YELLOW}TRUNCATED${RESET}`;
  }
}

function plainStatus(status: OverflowResult["status"]): string {
  switch (status) {
    case "ok":
      return "OK";
    case "overflow-width":
      return "OVERFLOW-W";
    case "overflow-height":
      return "OVERFLOW-H";
    case "truncated":
      return "TRUNCATED";
  }
}

// ---------- Table helpers ----------

function pad(str: string, width: number, align: "left" | "right" = "left"): string {
  const stripped = str.replace(/\x1b\[[0-9;]*m/g, "");
  const padding = Math.max(0, width - stripped.length);
  return align === "right" ? " ".repeat(padding) + str : str + " ".repeat(padding);
}

// ---------- Formatters ----------

function formatTable(results: OverflowResult[]): string {
  if (results.length === 0) return "No checks to report.";

  const headers = ["ID", "Status", "Lines", "TextW", "TextH", "ContW", "ContH", "OverflowH", "OverflowV", "Truncated"];

  // Compute column widths from data
  const rows = results.map((r) => [
    r.id,
    colorStatus(r.status),
    String(r.lineCount),
    `${r.textWidth}px`,
    `${r.textHeight}px`,
    `${r.containerWidth}px`,
    r.containerHeight != null ? `${r.containerHeight}px` : "-",
    r.overflow.horizontal > 0 ? `+${r.overflow.horizontal}px` : "0",
    r.overflow.vertical > 0 ? `+${r.overflow.vertical}px` : "0",
    r.overflow.linesTruncated > 0 ? `${r.overflow.linesTruncated} lines` : "0",
  ]);

  // Plain rows for width calculation (strip ANSI)
  const plainRows = results.map((r) => [
    r.id,
    plainStatus(r.status),
    String(r.lineCount),
    `${r.textWidth}px`,
    `${r.textHeight}px`,
    `${r.containerWidth}px`,
    r.containerHeight != null ? `${r.containerHeight}px` : "-",
    r.overflow.horizontal > 0 ? `+${r.overflow.horizontal}px` : "0",
    r.overflow.vertical > 0 ? `+${r.overflow.vertical}px` : "0",
    r.overflow.linesTruncated > 0 ? `${r.overflow.linesTruncated} lines` : "0",
  ]);

  const colWidths = headers.map((h, i) =>
    Math.max(h.length, ...plainRows.map((row) => row[i].length)),
  );

  const sep = colWidths.map((w) => "-".repeat(w + 2)).join("+");
  const headerLine = headers.map((h, i) => ` ${pad(h, colWidths[i])} `).join("|");
  const dataLines = rows.map((row) =>
    row.map((cell, i) => ` ${pad(cell, colWidths[i])} `).join("|"),
  );

  // Summary
  const total = results.length;
  const passing = results.filter((r) => r.status === "ok").length;
  const failing = total - passing;

  const lines = [
    "",
    `${BOLD}${CYAN}Pretext Overflow Monitor${RESET}`,
    "",
    headerLine,
    sep,
    ...dataLines,
    "",
    `${DIM}Total: ${total}${RESET}  ${GREEN}Pass: ${passing}${RESET}  ${failing > 0 ? `${RED}Fail: ${failing}${RESET}` : `Fail: 0`}`,
    "",
  ];

  return lines.join("\n");
}

function formatJson(results: OverflowResult[]): string {
  const summary = {
    total: results.length,
    passing: results.filter((r) => r.status === "ok").length,
    failing: results.filter((r) => r.status !== "ok").length,
  };

  return JSON.stringify({ summary, results }, null, 2);
}

function formatMarkdown(results: OverflowResult[]): string {
  if (results.length === 0) return "No checks to report.";

  const total = results.length;
  const passing = results.filter((r) => r.status === "ok").length;
  const failing = total - passing;

  const statusEmoji = (s: OverflowResult["status"]) => {
    switch (s) {
      case "ok":
        return "PASS";
      case "overflow-width":
        return "FAIL (width)";
      case "overflow-height":
        return "FAIL (height)";
      case "truncated":
        return "WARN (truncated)";
    }
  };

  const header = [
    "| ID | Status | Lines | Text W | Text H | Container W | Container H | Overflow H | Overflow V | Truncated |",
    "|----|--------|-------|--------|--------|-------------|-------------|------------|------------|-----------|",
  ];

  const rows = results.map(
    (r) =>
      `| ${r.id} | ${statusEmoji(r.status)} | ${r.lineCount} | ${r.textWidth}px | ${r.textHeight}px | ${r.containerWidth}px | ${r.containerHeight != null ? `${r.containerHeight}px` : "-"} | ${r.overflow.horizontal > 0 ? `+${r.overflow.horizontal}px` : "0"} | ${r.overflow.vertical > 0 ? `+${r.overflow.vertical}px` : "0"} | ${r.overflow.linesTruncated > 0 ? `${r.overflow.linesTruncated} lines` : "0"} |`,
  );

  const lines = [
    "## Pretext Overflow Report",
    "",
    `**Total:** ${total} | **Pass:** ${passing} | **Fail:** ${failing}`,
    "",
    ...header,
    ...rows,
    "",
  ];

  if (failing > 0) {
    lines.push("### Failing Checks", "");
    for (const r of results.filter((r) => r.status !== "ok")) {
      lines.push(
        `- **${r.id}**: ${plainStatus(r.status)} (text ${r.textWidth}x${r.textHeight}px in ${r.containerWidth}${r.containerHeight != null ? `x${r.containerHeight}` : "xauto"}px container)`,
      );
    }
    lines.push("");
  }

  return lines.join("\n");
}

// ---------- Public API ----------

/**
 * Generate a human-readable report from overflow results.
 *
 * @param results - Array of OverflowResult from checkOverflow
 * @param format  - Output format: "table" (terminal), "json", or "markdown"
 * @returns Formatted string
 */
export function generateReport(
  results: OverflowResult[],
  format: ReportFormat = "table",
): string {
  switch (format) {
    case "table":
      return formatTable(results);
    case "json":
      return formatJson(results);
    case "markdown":
      return formatMarkdown(results);
  }
}
