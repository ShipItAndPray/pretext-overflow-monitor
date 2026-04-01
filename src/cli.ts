#!/usr/bin/env node

import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { checkOverflow } from "./checker";
import { checkLocaleOverflow } from "./locale-checker";
import { generateReport } from "./reporter";
import type { ReportFormat, OverflowCheck, LocaleCheck, OverflowResult } from "./types";

// ---------- Arg parser ----------

interface CliArgs {
  config: string | null;
  format: ReportFormat;
  failOnOverflow: boolean;
  help: boolean;
}

function parseArgs(argv: string[]): CliArgs {
  const args: CliArgs = {
    config: null,
    format: "table",
    failOnOverflow: false,
    help: false,
  };

  for (let i = 2; i < argv.length; i++) {
    const arg = argv[i];

    if (arg === "--help" || arg === "-h") {
      args.help = true;
    } else if (arg === "--config" || arg === "-c") {
      args.config = argv[++i] ?? null;
    } else if (arg === "--format" || arg === "-f") {
      const val = argv[++i];
      if (val === "table" || val === "json" || val === "markdown") {
        args.format = val;
      } else {
        console.error(`Unknown format: ${val}. Must be table, json, or markdown.`);
        process.exit(1);
      }
    } else if (arg === "--fail-on-overflow") {
      args.failOnOverflow = true;
    } else {
      console.error(`Unknown argument: ${arg}`);
      process.exit(1);
    }
  }

  return args;
}

// ---------- Help ----------

const HELP = `
pretext-overflow — Detect text overflow in CI before render.

Usage:
  pretext-overflow --config <file.json> [options]

Options:
  -c, --config <path>       Path to JSON config file (required)
  -f, --format <fmt>        Output format: table (default), json, markdown
      --fail-on-overflow     Exit with code 1 if any overflow detected
  -h, --help                Show this help

Config file format:
  {
    "checks": [
      {
        "id": "hero-title",
        "text": "Welcome to our platform",
        "containerWidth": 320,
        "containerHeight": 48,
        "font": "24px Inter",
        "lineHeight": 28,
        "maxLines": 2
      }
    ]
  }

Locale config (auto-detected by "translations" key):
  {
    "checks": [
      {
        "id": "cta-button",
        "text": "Save",
        "containerWidth": 100,
        "font": "14px Inter",
        "translations": {
          "de": "Speichern",
          "fr": "Enregistrer",
          "ja": "保存する"
        }
      }
    ]
  }
`;

// ---------- Main ----------

function main(): void {
  const args = parseArgs(process.argv);

  if (args.help) {
    console.log(HELP);
    process.exit(0);
  }

  if (!args.config) {
    console.error("Error: --config is required. Use --help for usage.");
    process.exit(1);
  }

  const configPath = resolve(args.config);
  let raw: string;
  try {
    raw = readFileSync(configPath, "utf-8");
  } catch {
    console.error(`Error: Could not read config file: ${configPath}`);
    process.exit(1);
  }

  let config: { checks: (OverflowCheck | LocaleCheck)[] };
  try {
    config = JSON.parse(raw);
  } catch {
    console.error(`Error: Invalid JSON in config file: ${configPath}`);
    process.exit(1);
  }

  if (!config.checks || !Array.isArray(config.checks) || config.checks.length === 0) {
    console.error("Error: Config must have a non-empty 'checks' array.");
    process.exit(1);
  }

  // Detect if this is a locale config by checking for "translations" on the first check
  const isLocaleConfig = config.checks.some(
    (c) => "translations" in c && typeof (c as LocaleCheck).translations === "object",
  );

  let results: OverflowResult[];

  if (isLocaleConfig) {
    const localeResults = checkLocaleOverflow(config.checks as LocaleCheck[]);
    // Flatten locale results into a flat OverflowResult array for reporting
    results = localeResults.flatMap((lr) =>
      lr.results.map((r) => ({
        ...r,
        id: `${r.id} [${r.locale}]`,
      })),
    );
  } else {
    results = checkOverflow(config.checks as OverflowCheck[]);
  }

  const report = generateReport(results, args.format);
  console.log(report);

  if (args.failOnOverflow) {
    const hasOverflow = results.some((r) => r.status !== "ok");
    if (hasOverflow) {
      process.exit(1);
    }
  }
}

main();
