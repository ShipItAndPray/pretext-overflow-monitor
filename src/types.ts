/**
 * Input: a single overflow check to perform.
 */
export interface OverflowCheck {
  /** Component/element identifier */
  id: string;
  /** The text content to measure */
  text: string;
  /** Available container width in px */
  containerWidth: number;
  /** Optional maximum container height in px */
  containerHeight?: number;
  /** CSS font shorthand, e.g. '16px Inter' */
  font: string;
  /** Line height in px. Default: fontSize * 1.5 */
  lineHeight?: number;
  /** Optional line clamp (max visible lines) */
  maxLines?: number;
}

/**
 * Output: the result of a single overflow check.
 */
export interface OverflowResult {
  id: string;
  status: "ok" | "overflow-width" | "overflow-height" | "truncated";
  /** Actual widest line in px */
  textWidth: number;
  /** Actual total height in px */
  textHeight: number;
  /** Number of wrapped lines */
  lineCount: number;
  containerWidth: number;
  containerHeight?: number;
  overflow: {
    /** Pixels exceeding width (0 if fits) */
    horizontal: number;
    /** Pixels exceeding height (0 if fits) */
    vertical: number;
    /** Lines cut off by maxLines or height constraint */
    linesTruncated: number;
  };
}

/**
 * Input for locale-aware overflow checking.
 */
export interface LocaleCheck extends OverflowCheck {
  /** Map of locale code to translated text */
  translations: Record<string, string>;
}

/**
 * Output for a single locale within a locale check.
 */
export interface LocaleOverflowResult extends OverflowResult {
  locale: string;
}

/**
 * Full result for a locale check (one per id, contains all locales).
 */
export interface LocaleCheckResult {
  id: string;
  results: LocaleOverflowResult[];
  /** Locales that overflow */
  failingLocales: string[];
}

/**
 * Report output format.
 */
export type ReportFormat = "table" | "json" | "markdown";

/**
 * CLI config file shape.
 */
export interface OverflowConfig {
  checks: OverflowCheck[];
}

/**
 * CLI config file shape for locale checks.
 */
export interface LocaleOverflowConfig {
  checks: LocaleCheck[];
}
