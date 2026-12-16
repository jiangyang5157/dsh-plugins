# Development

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

`docs/preview.en.webp` and `docs/preview.zh.webp` are illustrative interface
mockups of the collapsed and expanded states. Their editable SVG sources are in
`docs/mockups/`; they are not live screenshots. The images are rasterized at
960 px wide for the documentation.
