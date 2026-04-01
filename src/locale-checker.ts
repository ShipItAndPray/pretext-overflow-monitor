import { checkOverflow } from "./checker";
import type {
  LocaleCheck,
  LocaleCheckResult,
  LocaleOverflowResult,
  OverflowCheck,
} from "./types";

/**
 * Check text overflow across multiple locales.
 *
 * For each LocaleCheck, the base `text` is treated as the default locale,
 * and every entry in `translations` is measured independently against the
 * same container constraints. This catches the classic i18n bug where
 * "Save" fits but "Enregistrer" does not.
 *
 * @param checks - Array of locale-aware overflow checks
 * @param locales - Optional subset of locale codes to check. If omitted,
 *                  all locales present in each check's translations are used.
 * @returns One LocaleCheckResult per input check
 */
export function checkLocaleOverflow(
  checks: LocaleCheck[],
  locales?: string[],
): LocaleCheckResult[] {
  return checks.map((check) => {
    const activeLocales = locales
      ? locales.filter((l) => l in check.translations)
      : Object.keys(check.translations);

    // Build an OverflowCheck per locale
    const localeChecks: { locale: string; overflowCheck: OverflowCheck }[] =
      activeLocales.map((locale) => ({
        locale,
        overflowCheck: {
          id: `${check.id}__${locale}`,
          text: check.translations[locale],
          containerWidth: check.containerWidth,
          containerHeight: check.containerHeight,
          font: check.font,
          lineHeight: check.lineHeight,
          maxLines: check.maxLines,
        },
      }));

    // Also check the base text as "default" locale
    const baseCheck: OverflowCheck = {
      id: `${check.id}__default`,
      text: check.text,
      containerWidth: check.containerWidth,
      containerHeight: check.containerHeight,
      font: check.font,
      lineHeight: check.lineHeight,
      maxLines: check.maxLines,
    };

    const allChecks = [baseCheck, ...localeChecks.map((lc) => lc.overflowCheck)];
    const rawResults = checkOverflow(allChecks);

    // Map back to LocaleOverflowResult
    const results: LocaleOverflowResult[] = [];

    // Default locale result
    const baseResult = rawResults[0];
    results.push({
      ...baseResult,
      id: check.id,
      locale: "default",
    });

    // Per-locale results
    for (let i = 0; i < localeChecks.length; i++) {
      const raw = rawResults[i + 1];
      results.push({
        ...raw,
        id: check.id,
        locale: localeChecks[i].locale,
      });
    }

    const failingLocales = results
      .filter((r) => r.status !== "ok")
      .map((r) => r.locale);

    return {
      id: check.id,
      results,
      failingLocales,
    };
  });
}
