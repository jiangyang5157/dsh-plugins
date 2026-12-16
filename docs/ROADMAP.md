# Billing plugin roadmap

The working milestones for `@jiangyang5157/dsh-deepseek-billing`.

## M0 — data core

- Parse the official English and Chinese Models & Pricing tables.
- Normalize peak windows to Asia/Shanghai and validate the footnote.
- Parse legacy model aliases into the canonical billed model.
- Bundle the 2026–2027 Chinese public-holiday calendar with coverage state.
- Unit-test price parsing, half-open peak windows, holidays, switches, horizon
  lanes, formatting, panel placement, DTO validation, and account-state clearing.

Status: implemented.

## M1 — working Host and Client

- One package with independent Host and Client halves.
- Authenticated, read-only pricing route with lazy conditional refresh,
  single-flight requests, last-good retention, and backoff.
- Browser store with visible-only timers, client-only cadence for pricing and
  balance, focus wake, and bounded retries.
- Composer-dock entry plus focus-trapped detail panel and a real installed
  DeepSeek account balance.

Status: implemented; live test-profile verification is tracked below.

## M2 — UX details

- Single-line 22px composer row with a compact 24-hour peak timeline,
  countdown, balance, and compact stale/snapshot flag; official prices belong
  to the expanded panel.
- 24-hour Beijing billing horizon with peak bands and current-time marker.
- Model price table with active-period highlighting, current-session tag,
  currency toggle, and incomplete-table handling.
- Wallet composition bar, per-currency rows, small wallet-currency labels, and
  display of granted versus topped-up balances.
- Localized English/Chinese text, focus trap, Escape/outside dismissal, focus
  return, reduced-motion handling, and explicit loading/stale/error/signed-out
  states.
- Verification status with relative age beside the refresh control; exact
  year-qualified local time in the tooltip/assistive text; clear no-data versus
  stale-data messages and live region announcements.
- Balance decoupled from account availability; sign-out and credential changes
  clear the wallet through the account state stream.

Status: implemented after the UX review pass.

## M3 — publishable package

- Host and Client build outputs, package file allowlist, locale metadata,
  original icon, detail document, and artifact checks.
- Reproducible fallback snapshot update from the official pages.
- Release workflow and market-index generation from npm metadata.
- Npm publication and the live market index depend on the account holding
  publishing rights for the package scope.

Status: package implementation and artifact checks are implemented; npm
publication is waiting for npm authentication.

## M4 — release-candidate verification

- Install the built package into a clean test profile, not the desktop profile.
- Exercise the Host route and package discovery from that profile.
- Verify connected-UI registration where a controlled page is available;
  report browser-visual limits instead of substituting a mock page.
- Run the UI/UX review, fix substantiated issues, and re-run tests, typecheck,
  artifact checks, pack checks, and the live official-source check.
- Check the seven-day source watcher on CI and keep the fallback refreshable.

Status: verification complete within this environment's limits. The desktop
profile was not modified. Publication remains blocked on the npm credential
noted in M3.

## Verification record — 2026-12-16

- `27` package tests and `2` market-index tests pass; typecheck, build, artifact
  checks, and pack checks pass.
- The live official-source check passes: the bundled snapshot matches the
  official English and Chinese pricing pages.
- A clean profile installed the final `32.2 kB` tarball. Its Host route returns
  `401` unauthenticated and `200` with the page-auth cookie; after refresh both
  currency sources report a verification time and no error.
- After the initial M4 run, the collapsed row was refined with the compact
  24-hour peak timeline. The rebuilt tarball was reinstalled into the clean
  profile, and the boot manifest, served client asset, and Host refresh were
  rechecked.
- The row was then simplified again after review: the model/price pair moved
  out of the collapsed row and remains available in the expanded panel. The
  package was rebuilt, retested, and reinstalled into the clean profile.
- A live desktop test found the optional account child still showing a disabled
  balance. The cause was a missing `remote` injection alongside `remote.account`
  in the child context; the rebuilt package adds it, and the artifact check now
  guards that dependency list.
- The browser boot manifest contains
  `@jiangyang5157/dsh-deepseek-billing/client.js`, marked `immediately` and
  ordered after `@deepseek-ai/dsh-client-ui-conversation`. The served client
  asset returns `200` and passes `node --check`; loading the built module
  through its module-loader factory exports `apply` and a top-level
  `inject` of `['slots', 'locale']`, so pricing does not depend on account
  access at activation time.
- The desktop profile was not modified. No controlled browser was available, so
  live slot rendering, the detail panel, and the account sign-in flow were not
  visually exercised. The account-state and optional-account paths are covered
  by unit tests, not a connected browser.
- The seven-day source-check workflow is present but was not dispatched from
  this environment. Publishing and the live market index wait for npm
  authentication.
