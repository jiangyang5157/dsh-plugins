# dsh-plugins

DeepSeek Harness plugins maintained by
[jiangyang5157](https://github.com/jiangyang5157).

Each plugin is an independently versioned npm bundle in this workspace. The
repository shares development tooling, not runtime plugin rows.

## Plugins

### [DeepSeek billing](plugins/deepseek-billing/README.md)

[Plugin README](plugins/deepseek-billing/README.md) · [npm package](https://www.npmjs.com/package/@jiangyang5157/dsh-deepseek-billing) · [Market index](https://jiangyang5157.github.io/dsh-plugins/index.json)

`@jiangyang5157/dsh-deepseek-billing` adds an auto-refreshing DeepSeek billing
row beneath the composer for peak/off-peak status and account balance, with a
detail panel for official model prices, the 24-hour horizon, session
applicability, and wallet breakdown. It requires a signed-in DeepSeek account
for the balance.

## Development

```bash
pnpm install
pnpm build
pnpm typecheck
pnpm test
pnpm check
pnpm billing:artifact
pnpm billing:pack
```

Install a built plugin directory into a dedicated test profile, never the
`desktop` profile. See the [plugin README](plugins/deepseek-billing/README.md)
for its data sources and limits.

## Layout

```text
plugins/
  deepseek-billing/   # one npm package = one installable/enabled plugin
scripts/              # release and market-index helpers
docs/                 # repository-level design and roadmap notes
market/               # generated market index, deployed by the release workflow
```

The market index is generated from published npm packages; it is not edited by
hand. There is no umbrella plugin that bundles multiple plugins as dependencies.

## Release and market

Bump the package version, commit the change, and manually dispatch the
**Release billing plugin** GitHub workflow. It publishes the package using the
`NPM_TOKEN` repository secret, generates and validates the market index, and
deploys it through GitHub Pages. The Pages source must use GitHub Actions.

The first publication of a new package can take a few minutes to become
available on npm; npm may briefly show a `0.0.0-stage` placeholder while it is
processed. The release workflow waits for the exact published version before
generating the index. If publication succeeds but a later step fails, dispatch
the workflow again with `skip_publish` enabled to regenerate and deploy the
market index without publishing the version again.

```bash
pnpm market:index
pnpm market:validate
```

The default public index URL is
`https://jiangyang5157.github.io/dsh-plugins/index.json`. Override
`MARKET_INDEX_URL` if the site lives elsewhere. Index generation intentionally
fails until at least one qualifying package version has been published to npm.

## License

MIT
