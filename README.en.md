# dsh-costbar

[中文](./README.md) | [English](./README.en.md)

> **A zero-config, local-only session cost ledger in your DeepSeek Harness status bar.** Switch models mid-session or cross DeepSeek peak/off-peak windows — every request is priced by its own model and timestamp. Comes with a one-click shareable bill and a visual usage yearbook.

A lightweight plugin for [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) (DSH). It places a small battery-cost pill right between the official usage pill and the context meter. Click it for a per-model breakdown or open the full usage dashboard.

> ℹ️ **Formerly `dsh-cost-meter`** (renamed to `dsh-costbar` in v0.4.1 because the npm package name `dsh-cost-meter` belongs to a different project). Do **not** run `dsh plugin add dsh-cost-meter` — that installs someone else's package. Internal plugin row id, `cost-meter.json` data file and `/ds-cost/*` routes are unchanged, so existing accumulated data is preserved.

![status](https://img.shields.io/badge/DSH-0.4.x-blue) [![License: MITNC-1.0](https://img.shields.io/badge/License-MITNC--1.0-red.svg)](./LICENSE)

## Highlights

- **Live cost in the status bar**: ticks up in real time during a conversation, with a pulsing dot while running.
- **13 vendors / 108 models**: built-in official list prices — CNY for domestic vendors, USD for international ones.
- **Priced per sample, not by totals**: each usage sample uses its own `message.source.model` and `provider` (handles ambiguous short codes across routing groups). Switching models mid-session is priced per model, separately.
- **DeepSeek peak/off-peak split**: peak vs off-peak is decided by **each sample's own timestamp**, so conversations spanning a rate boundary split accurately. Hovering the pill shows the current period.
- **CNY and USD never mix**: always tracked and displayed as separate totals.
- **One-click "Copy bill"**: copies a clean Markdown summary (total, per-model breakdown, peak/off-peak amounts, cache hit rate, price-check date) to your clipboard for notes, expenses, or sharing.
- **Local price override table (new in 0.4.2)**: map private relay model codes, set custom per-model rates, or apply discount multipliers via a local JSON file — hot-reloaded within seconds, no restart needed.
- **Usage yearbook & dashboard**: yearly contribution heatmap, iceberg chart, model × time punch card, and per-model detail table.
- **Reset = re-price (no data loss)**: "Reset this session" recalculates the price with the current price table without deleting session data or token counts.
- **Matches official tokenMeter accounting**: replicates the official `addReplacing` semantics, retry deduplication, and unique `(turn, step)` handling — verified down to the exact token on real logs.
- **Zero runtime dependencies, local-only**: reads your local session logs (multi-frame zstd) for cold-start rebuild; uploads nothing, requires no extra API keys.

### What it intentionally does NOT do

No account balance queries, no Coding Plan subscription quota management, no automatic web-wide price sync. If you want an all-in-one dashboard with balances and quotas, there are mature full-featured plugins for that. `dsh-costbar` focuses on being lightweight, accurate per request, and zero-config.

## Screenshots

> All previews are rendered by the real plugin frontend components with **purely fictional synthetic data**. No real user usage, cost, or configuration data is included.

### Live demo (real DSH UI + synthetic numbers)

![dsh-costbar demo](./assets/demo.gif)

### Status bar & session details

![Status bar and details](./docs/images/preview-panel.png)

### Usage overview (heat map)

![Usage overview](./docs/images/preview-overview.png)

### Usage details

![Usage details](./docs/images/preview-details.png)

## Requirements

- DSH `^0.4.0-rc.1` (verified on `0.4.0-rc.1`)
- Node.js `>= 24.9.0`

## Installation

> **Important**: the npm package `dsh-cost-meter` is a different project. Do not run `dsh plugin add dsh-cost-meter`.

**Easiest**: send this sentence to DSH:

> 帮我安装插件“https://github.com/LINK01LI/dsh-costbar”
>
> (or simply: "Install the plugin at https://github.com/LINK01LI/dsh-costbar")

Or install the prebuilt release tarball via CLI (replace `<profile>` with your profile name, e.g. `web` or `desktop`):

```bash
dsh plugin --profile <profile> add https://github.com/LINK01LI/dsh-costbar/releases/download/v0.4.2/dsh-costbar-0.4.2.tgz
```

Restart your DSH client after installation.

## Local price overrides

If a relay/router exposes private model codes (otherwise marked "unpriced") or you pay a **discounted rate** instead of official list price, create this optional file:

```
<DSH_HOME>/cost-meter-pricing-override.json
```

(`~/.dsh/cost-meter-pricing-override.json` on Linux/macOS, or `C:\Users\<you>\.dsh\cost-meter-pricing-override.json` on Windows.)

All rates are **per 1 million tokens**:

```json
{
  "updatedAt": "2026-12-27",
  "multiplier": 1,
  "models": {
    "my-private-code": "deepseek-v4.1-flash",
    "magpie/discount-code": { "aliasOf": "deepseek-v4.1-flash", "label": "Relay 50%", "multiplier": 0.5 },
    "my-relay-model": { "label": "Custom relay", "currency": "CNY", "input": 1.5, "output": 6, "cacheRead": 0.15 },
    "peak-relay": { "currency": "CNY", "input": 1, "output": 4, "peak": { "input": 2, "output": 8 } },
    "usd-relay": { "currency": "USD", "input": 2, "output": 10 }
  }
}
```

- **String shorthand**: `"code": "builtin-model-id"` — price it like a built-in model.
- **`aliasOf` + multiplier**: `{ "aliasOf": "...", "multiplier": 0.5, "label": "..." }` — use a built-in model's rates scaled by a factor.
- **Custom rates**: `input` and `output` are required non-negative numbers. Optional `currency` (`CNY` default, or `USD`), `cacheRead` (default `0`), `cacheWrite` (defaults to input rate). Add a `peak` object (`input`/`output`/`cacheRead`) to enable peak/off-peak pricing, with top-level fields used as off-peak rates.
- **Top-level `multiplier`**: global scaling factor (e.g. `0.6` for a 40%-off relay discount).
- **Scoped keys**: `"provider/model"` matches only that provider (takes precedence over bare model names), solving ambiguous short codes across routing groups.
- **Safety & hot reload**: user rules take precedence over built-ins; invalid entries are skipped with messages exposed in `overrideInfo.errors` at `/ds-cost/state`, never crashing the plugin. Edits hot-reload within ~3 seconds; click "Reset this session" to re-price historical turns in the session.

## Pricing & currencies

- All prices are stored in `src/pricing.js` (`PRICING`), last checked **2026-12-24**, in units of currency per 1M tokens.
- Domestic vendors are priced in CNY (`¥`), international vendors in USD (`$`). Totals are **never summed across currencies**.
- Retry semantics mirror the official tokenMeter: retried attempts replace previous usage rather than double-counting.

## HTTP endpoints (local)

| Method | Path | Description |
|---|---|---|
| GET | `/ds-cost/state` | All session totals + merged pricing + peak status + `overrideInfo` |
| GET | `/ds-cost/session?id=<sessionId>` | Single-session breakdown (including per-model rows) |
| GET | `/ds-cost/stream?id=<sessionId>` | Server-sent events for live updates |
| GET | `/ds-cost/pricing` | Built-in price table (read-only) |
| GET | `/ds-cost/usage` | Daily model usage (`days[]`) + today/week/month/total summaries |
| POST | `/ds-cost/reset?id=<sessionId>` | Re-price the session from logs without deleting data |

## Tests

```bash
node test/pricing.test.mjs
```

Runs **241 assertions** with plain Node (no DSH runtime needed), covering model normalization, peak/off-peak tiers, context-length tiers, mid-session model switches, retry deduplication, separate currencies, local price overrides, and client JSX/style guardrails.

## Known limitations

- Local estimate based on list prices, **not an official bill**.
- Built-in price table is a constant and needs updating when vendors change prices; `updatedAt` is exposed in API responses.
- Only assistant message/attempt usage is metered (excluding non-token charges).
- Audio input is priced at text tier rates; unlisted models (without overrides) are marked unpriced rather than guessed.

## Choosing between similar plugins

- Need **account balances, Coding Plan quotas, automatic price sync, budget alerts**? Choose one of the mature all-in-one plugins in the ecosystem.
- Need **zero config, zero dependencies, local-only privacy**, accurate per-model and peak/off-peak session costs, a clean usage yearbook, and a copyable bill? Choose **dsh-costbar**.

## Related plugins

- [TUcookie/dsh-offpeak-saver](https://github.com/TUcookie/dsh-offpeak-saver) — off-peak task scheduler ("when to run to save money"); pairs naturally with dsh-costbar ("how much was actually spent").

## Feedback & License

Issues and suggestions: https://github.com/LINK01LI/dsh-costbar/issues

License: [MIT + NO CLAUDE License (MITNC-1.0)](./LICENSE)
