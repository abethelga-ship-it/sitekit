# sitekit

Shared Astro engine for a family of deep niche directory and info sites. A site never edits engine code. It brings a niche config, theme tokens, slot components, and its own `data/` and `content/` folders. sitekit validates provenance, applies quality gates, and builds a static site for Cloudflare Pages.

The first consumer is homegolf.fyi. Later sites (a synth hub, a Dayton play guide) pin the same engine.

## Consumer setup

```bash
npm install github:abethelga-ship-it/sitekit#v0.1.0 astro
cat > astro.config.ts <<'EOF'
import { defineConfig } from 'astro/config';
import sitekit from 'sitekit/astro';
export default defineConfig({ integrations: [sitekit()] });
EOF
# Write sitekit.config.ts with defineNiche(), plus data/ and content/guides/.
npx sitekit validate
npx sitekit gate
npx sitekit build
```

`astro.config.ts` only registers the integration. Do not add `src/pages` routes that collide with the engine. Node 22 or newer. The build writes `dist/` for Cloudflare Pages (output directory `dist`, 20,000 file limit per site).

A working copy of that layout is `examples/minimal`. Its records are fixtures. Production thresholds are the defaults in `defineNiche` (8 / 15 attributes, 5 / 3 / 3 hub minimums, 180-day verification, 365-day noindex), not the lower numbers in the example.

## CLI

| Command | What it does |
| --- | --- |
| `sitekit validate` | Schema, provenance, and references. Exit 1 on errors. |
| `sitekit gate` | What will publish, noindex, tombstone, or not generate, with reasons. |
| `sitekit build` | Validates, then `astro build`, plus sitemap, robots, llms files, and JSON-LD. |
| `sitekit report` | Tier counts, stale facts, orphan warnings. |
| `sitekit ingest` | Stub. TODO in v0.2: pull licensed snapshots into `data/inbox/`. |
| `sitekit merge` | Stub. TODO in v0.2: merge reviewed inbox rows without dropping provenance. |
| `sitekit verify` | Stub. TODO in v0.2: re-check facts and refresh `verified_at`. |

`--root`, `--config`, `--now YYYY-MM-DD`, and `--json` are accepted by the read-only commands. `--now` also applies to `build`.

## What a site owns

```
astro.config.ts          sitekit() integration
sitekit.config.ts        defineNiche(...)
data/                    JSON records (file or directory per entity)
content/guides/*.md      guides with ---json frontmatter
src/theme.css            optional CSS variable overrides
src/slots/*.astro        optional Header, Footer, HomeHero, HomeBelow,
                         ListingAside, GuideAside, ProductAside
```

## Public API

`defineNiche`, `attr`, `formFields`, `PROVENANCE_FIELDS`, `loadSite`, `evaluateSite`, `buildManifest`, `buildArtifacts`, and the types they return. The Astro integration is the default export of `sitekit/astro`.

Components, for a site that renders a custom page with the same primitives:

- `sitekit/components/Layout.astro`
- `sitekit/components/FactList.astro`
- `sitekit/components/FaqList.astro`
- `sitekit/components/Disclosure.astro`
- `sitekit/components/OfferLink.astro`
- `sitekit/components/Breadcrumbs.astro`
- `sitekit/components/JsonLd.astro`
- `sitekit/components/ClaimLink.astro`
- `sitekit/components/CardList.astro`
- `sitekit/components/Hub.astro`

Offer links are rendered with `rel="sponsored nofollow noopener noreferrer"`. There is no lead form.

## Develop

```bash
npm install
npm test
npm run example:validate
npm run example:gate
npm run example:build
node scripts/check-example-dist.mjs
```

`npm test` rebuilds `dist/` first. See [ARCHITECTURE.md](ARCHITECTURE.md) for the data model, gates, and versioning, and [CHANGELOG.md](CHANGELOG.md) for releases.
