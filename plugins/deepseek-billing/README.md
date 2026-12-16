# DeepSeek billing

A DeepSeek Harness plugin that adds a small billing row below the composer:

```text
▁▃▁▅▁ 空闲 · 距高峰 3小时12分   余额 $41.76
```

It reads the official DeepSeek pricing pages and the balance of the DeepSeek
account signed in to DSH. The leading bar is a compact 24-hour peak schedule
in Beijing time, not a progress bar. Click the row to open the price table,
the full labeled horizon, current-session applicability, and wallet breakdown.
The collapsed row keeps to the ambient signals; official model prices and the
full table live in the panel.

The same row in English:

```text
▁▃▁▅▁ Off-peak · Peak in 3h 12m   Balance $41.76
```

## Install

Requires DeepSeek Harness `0.3.0-rc.2` or another release in the `0.3.x` line.
The billing row does not require an account. The balance portion additionally
requires DSH's DeepSeek account service and an account signed in under
**Settings → Account**; no API key is requested. Without that service or
permission, the billing row still renders and the balance section explains that
it is unavailable.

From the Plugins page, use **Add plugin** with the package name once it is
published, or install this directory while developing:

```bash
pnpm install
pnpm --filter @jiangyang5157/dsh-deepseek-billing build
```

Then install the directory through DSH's plugin manager or a dedicated test
profile. Do not use the `desktop` profile for development.

## What it does

- Shows the current peak/off-peak period, a next-switch countdown, and a
  compact 24-hour peak timeline using the same geometry as the panel's full
  horizon. The expanded panel shows the current session's selected model and
  official cache-hit/miss input and output prices when the session uses an
  official DeepSeek provider.
- Revalidates the English (USD) and Chinese (CNY) official price pages with
  conditional requests at most every six hours, retaining the last verified
  table on failure.
- Validates the peak windows, weekday rule, and timezone with the official
  pricing pages. The current period, 24-hour horizon, and countdown are computed
  locally from that verified rule, the device clock in Beijing time, and the
  bundled 2026–2027 Chinese public-holiday calendar. That holiday list is not
  re-fetched by the six-hour price check; dates outside it carry a coverage
  warning.
- Reads the signed-in account's topped-up and granted balances on mount, focus,
  and every five minutes while visible, and follows the account state stream so
  a sign-out or credential replacement clears the wallet immediately.
- Keeps the last balance visible with a stale marker if a refresh fails, and
  never turns an unavailable or signed-out account into a zero balance.
- Labels freshness as verified, updating, stale, or built-in snapshot beside the
  refresh control, with the relative age. The exact year-qualified local time
  remains in the tooltip and assistive text; the compact row marks stale data
  itself.
- Follows DSH's active locale: the row, panel copy, table labels, errors,
  loading states, and accessibility text switch between English and Chinese.
- Defaults the price currency to the account's single wallet currency when no
  explicit currency preference exists; the panel labels wallet currencies and
  lets you switch the price currency.

The detail document is at [docs/DETAIL.md](docs/DETAIL.md).

## Deliberate limits

- API-key-only installations do not get a balance in this version.
- Prices are only applied to a session for the official providers
  `deepseek-account` and `deepseek-official`; other gateways see the reference
  table and a non-official notice.
- The Open Platform API exposes no usage history or quota, so there is no
  invented "used / limit" amount and no session-spend estimate yet.
- The holiday calendar covers 2026–2027 and marks dates outside that range as
  unverified.

## Development

```bash
pnpm install
pnpm --filter @jiangyang5157/dsh-deepseek-billing test
pnpm --filter @jiangyang5157/dsh-deepseek-billing typecheck
pnpm --filter @jiangyang5157/dsh-deepseek-billing build
pnpm --filter @jiangyang5157/dsh-deepseek-billing check:artifact
```

Update the bundled offline price snapshot from the official pages:

```bash
pnpm --filter @jiangyang5157/dsh-deepseek-billing fallback
```

The package has no runtime dependencies. React is supplied by the DSH Client
module table. `lib/` is generated and is included in the published package; the
Client artifact is wrapped for DSH's lazy module loader by the build script.

## Sources

- [Models & Pricing](https://api-docs.deepseek.com/quick_start/pricing/)
- [中文模型与价格](https://api-docs.deepseek.com/zh-cn/quick_start/pricing/)
- [2026 holiday notice](https://www.gov.cn/zhengce/zhengceku/202511/content_7047091.htm)
- [2027 holiday notice](https://www.gov.cn/zhengce/zhengceku/202611/content_7085102.htm)
