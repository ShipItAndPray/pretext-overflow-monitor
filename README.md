# @shipitandpray/pretext-overflow-monitor

Detect text overflow in CI before any browser render. Zero browser, zero DOM, pure arithmetic.

Uses [@chenglou/pretext](https://github.com/chenglou/pretext) to measure text against container constraints and reports which elements will overflow — before your users ever see a broken layout.

**[Live Demo](https://shipitandpray.github.io/pretext-overflow-monitor/)**

## Install

```bash
npm install @shipitandpray/pretext-overflow-monitor @chenglou/pretext
```

## Quick Start

### Programmatic API

```typescript
import { checkOverflow, generateReport } from "@shipitandpray/pretext-overflow-monitor";

const results = checkOverflow([
  {
    id: "hero-title",
    text: "Welcome to Our Platform — The Best Way to Ship Fast",
    containerWidth: 320,
    containerHeight: 56,
    font: "24px Inter",
    lineHeight: 28,
    maxLines: 2,
  },
  {
    id: "cta-button",
    text: "Get Started Free",
    containerWidth: 120,
    font: "14px Inter",
  },
]);

// Print a colored table to the terminal
console.log(generateReport(results, "table"));

// Or get JSON for programmatic use
const json = generateReport(results, "json");

// Or markdown for PR comments
const md = generateReport(results, "markdown");
```

### CLI

```bash
# Print a table to stdout
pretext-overflow --config overflow-checks.json --format table

# Output JSON
pretext-overflow --config overflow-checks.json --format json

# Fail CI if any overflow detected
pretext-overflow --config overflow-checks.json --fail-on-overflow
```

### Config File Format

```json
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
    },
    {
      "id": "nav-link",
      "text": "Documentation & API Reference",
      "containerWidth": 150,
      "font": "14px Inter"
    }
  ]
}
```

## i18n / Locale Checking

The killer feature: catch overflow in translated strings before they hit production.

```typescript
import { checkLocaleOverflow } from "@shipitandpray/pretext-overflow-monitor";

const results = checkLocaleOverflow([
  {
    id: "save-button",
    text: "Save",
    containerWidth: 80,
    font: "14px Inter",
    translations: {
      de: "Speichern",
      fr: "Enregistrer",
      ja: "保存する",
      pt: "Salvar alteracoes",
    },
  },
]);

// results[0].failingLocales => ["fr"] (if "Enregistrer" overflows)
```

### Locale Config File

The CLI auto-detects locale configs when checks contain a `translations` field:

```json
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
```

## Batch Mode

For large-scale checks (hundreds of components), use `checkOverflowBatch` which groups checks by font for better cache performance:

```typescript
import { checkOverflowBatch } from "@shipitandpray/pretext-overflow-monitor";

const results = checkOverflowBatch(allChecks); // same API, same results, faster
```

## CI Integration

### GitHub Actions

```yaml
name: Overflow Check
on: [pull_request]

jobs:
  overflow:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 20
      - run: npm ci
      - run: npx pretext-overflow --config overflow-checks.json --fail-on-overflow
```

### GitHub Actions with PR Comment

```yaml
name: Overflow Check
on: [pull_request]

jobs:
  overflow:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 20
      - run: npm ci

      - name: Run overflow check
        id: overflow
        run: |
          npx pretext-overflow --config overflow-checks.json --format markdown > overflow-report.md
          npx pretext-overflow --config overflow-checks.json --fail-on-overflow
        continue-on-error: true

      - name: Comment PR
        if: always()
        uses: actions/github-script@v7
        with:
          script: |
            const fs = require('fs');
            const body = fs.readFileSync('overflow-report.md', 'utf8');
            github.rest.issues.createComment({
              issue_number: context.issue.number,
              owner: context.repo.owner,
              repo: context.repo.repo,
              body: body,
            });

      - name: Fail if overflow
        if: steps.overflow.outcome == 'failure'
        run: exit 1
```

### GitLab CI

```yaml
overflow-check:
  stage: test
  script:
    - npm ci
    - npx pretext-overflow --config overflow-checks.json --fail-on-overflow
```

## API Reference

### `checkOverflow(checks: OverflowCheck[]): OverflowResult[]`

Main function. Measures each text against its container constraints.

### `checkOverflowBatch(checks: OverflowCheck[]): OverflowResult[]`

Same as `checkOverflow` but groups by font for better cache locality. Use for large batches.

### `checkLocaleOverflow(checks: LocaleCheck[], locales?: string[]): LocaleCheckResult[]`

Checks all translations for each component. Optionally filter to specific locales.

### `generateReport(results: OverflowResult[], format?: ReportFormat): string`

Formats results as `"table"` (colored terminal), `"json"`, or `"markdown"`.

### Result Statuses

| Status | Meaning |
|--------|---------|
| `ok` | Text fits within all constraints |
| `overflow-width` | Text wider than container (single line exceeds width) |
| `overflow-height` | Wrapped text taller than container height |
| `truncated` | Text exceeds maxLines clamp |

## How It Works

This tool uses [Pretext](https://github.com/chenglou/pretext) to compute text metrics (width, line breaks, height) from font data alone — no browser, no canvas, no DOM. Pretext parses font files and performs the same shaping/layout calculations that a browser would, making the results accurate enough for CI overflow detection.

## License

MIT
