# Architecture

sitekit is a library. Each niche site is its own repo and depends on a git tag:

```json
{ "dependencies": { "sitekit": "github:abethelga-ship-it/sitekit#v0.1.0", "astro": "^7.4.14" } }
```

Before 1.0, a minor bump may break the config or the data shape. Patch releases do not. Sites pin the tag. They do not vendor or edit engine files.

`dist/` is committed so a consumer install works when npm skips devDependencies. If TypeScript is present, `prepare` rebuilds it. The package needs Node 22+ because the CLI imports the site's `sitekit.config.ts` with Node's type stripper.

## Data model

References use **ids**. URLs use **slugs**. They may differ (`cat_indoor` vs `indoor-simulators`).

| Entity | Where it lives | Becomes a page when |
| --- | --- | --- |
| source | `data/sources.json` or `data/sources/*.json` | never |
| listing | `data/listings.json` or `data/listings/*.json` | T1 or T2, or a closed tombstone |
| category | `data/categories.*` | enough indexable T1/T2 listings |
| place | `data/places.*` | enough indexable T1/T2 listings |
| category × place | derived, plus `data/intros.*` | enough listings and a reviewed intro |
| brand | `data/brands.*` | enough indexable products or listings |
| product | `data/products.*` | description, fresh attributes, a source |
| offer | `data/offers.*` | never (rendered on the related record) |
| guide | `content/guides/*.md` | not a draft, reviewed, long enough |
| event | `data/events.*` | not a draft, summary long enough |
| faq | `data/faqs.*` | enough answers for one `/faq/` page |

JSON files may be one object or an array. A directory of JSON files is concatenated with the single file of the same name. Guides use JSON frontmatter, not YAML:

```md
---json
{ "id": "guide_budget", "slug": "budget-a-home-simulator", "title": "…", "kind": "howto", "draft": false, "reviewed_by": "…", "reviewed_at": "2026-11-02", "steps": [{ "name": "…", "text": "…" }] }
---

Markdown body.
```

`kind` is `article` (Article JSON-LD) or `howto` (HowTo JSON-LD, at least two steps).

### Attributes and provenance

`defineNiche` declares listing and product attributes with `attr.string`, `attr.number`, `attr.boolean`, `attr.enum`, `attr.stringList`, and `attr.hours`. `formFields(niche, entity)` is the derived field list. Every stored value is:

```json
{ "value": 12.5, "src": ["src_owner"], "verified_at": "2026-11-20", "method": "owner-confirmed" }
```

`method` is `owner-confirmed`, `source-confirmed`, `hand-researched`, or `osm`. `src` ids must exist on source records, which require `url`, `retrieved_at`, and `license`. Unknown attribute keys are validation errors. Fact blocks, facets, and the extra `PropertyValue` entries in JSON-LD all read this schema.

These listing keys are mapped onto schema.org when present: `streetAddress`, `addressLocality`, `addressRegion`, `postalCode`, `addressCountry`, `telephone`, `email`, `website`, `latitude`, `longitude`, `openingHours`, `showroom`, `serviceArea`, `priceRange`, `image`. `openingHours` uses the hours type (`day`, `opens`, `closes`). A venue without lat/lng still builds, with a warning. A dealer without `showroom` and `serviceArea` warns. `url` in JSON-LD is the business website when that attribute exists, and `mainEntityOfPage` is the directory URL.

`distinctive` and `field_note` are editorial, not sourced facts. "Human-written" is enforced by presence and minimum length. v0.1 does not try to detect generated text.

### Profiles

- `dealer` emits schema.org `Store`. Showroom and service area are facts.
- `venue` emits `SportsActivityLocation` and `LocalBusiness`, plus `GeoCoordinates` and `openingHoursSpecification` when those facts exist.

`temporarily-closed` is a banner. Only `closed` becomes a tombstone.

## Gates

Defaults live in `DEFAULT_GATES`. A site may override any of them. The example fixture lowers the counts so the sample stays small; homegolf.fyi should keep the defaults.

An attribute counts toward T1/T2 only when its `verified_at` is within `t1.maxVerifiedAgeDays` (default 180) of the build date. The build date is UTC today, unless the niche sets `clock` (fixtures only; `validate` warns) or the CLI passes `--now`.

Independent sources are distinct source hosts, not distinct ids on the same host. One `owner-confirmed` attribute satisfies the source rule when `ownerConfirmedSatisfies` is true.

| Outcome | Rule |
| --- | --- |
| T0, omit | Below the T1 bar. The row stays in the dataset and gets no URL. |
| T1, publish | At least 8 fresh attributes, the source rule, and a distinctive line. |
| T2, publish | T1 plus 15 fresh attributes, a reviewed field note, and 3 fact-based FAQs. A fact-based FAQ cites attributes that exist on the record. |
| noindex | The page still builds, but the newest governing date is older than `staleNoindexDays` (default 365). It is omitted from the sitemap and `llms.txt`. With the defaults, a listing that still qualifies as T1 was verified within 180 days, so this mostly catches guides, events, and intros, or a site that sets the noindex window inside the T1 window. |
| tombstone | `status: "closed"` and the listing would meet T1 if freshness were ignored. Static HTML plus a generated `dist/_worker.js` that returns HTTP 410 on Cloudflare Pages. `_redirects` cannot emit 410. Sites with no noindex or tombstone pages stay purely static. |
| hub omit | A category needs 5 indexable T1/T2 listings, a place needs 3, a category × place needs 3 plus a reviewed intro in `data/intros`. T2 counts as T1. noindex, tombstone, and T0 rows do not keep a hub alive. |
| guide omit | `draft: true`, missing `reviewed_by` / `reviewed_at`, body under the minimum, or a how-to with too few steps. Drafts never build. |
| product omit | Draft, short description, or not enough fresh sourced attributes. Products do not use T2. |

Offers are not pages. A thin affiliate URL would be a doorway page and would burn the 20,000-file budget. Facets are on-hub groupings, not their own URLs, for the same reason. There is no pagination in v0.1.

`sitekit gate` prints one row per candidate. `sitekit report` adds tier counts, facts older than the T1 window, and warnings (unused sources, missing geo, fixed clock). Validation errors fail `validate` and `build`. Omissions do not.

## URLs and HTML

Trailing-slash directory URLs:

```
/                                 home
/listings/{slug}/                 listing
/categories/{slug}/               category hub
/places/{slug}/                   geo hub
/browse/{category}/{place}/       category × place
/brands/{slug}/                   brand
/products/{slug}/                 product
/guides/{slug}/                   guide
/events/{slug}/                   event
/faq/                             site FAQs, when there are enough
```

`urls` in the niche config can rename those prefixes. Every page has a canonical link, a meta description, Open Graph tags, and a JSON-LD `@graph` (the entity, `BreadcrumbList`, `FAQPage` when there are questions, `ItemList` on hubs, `WebSite` on the home page). Tombstones emit `WebPage` only, so a closed business is not offered as an open `Store`.

`sitemap.xml` lists `publish` URLs only. `robots.txt` allows crawling and points at the sitemap. noindex is a meta robots tag (and `X-Robots-Tag` when the worker exists), not a `Disallow`. `llms.txt` follows the llmstxt.org outline. `llms-full.txt` adds facts, steps, and guide text for indexable pages.

Pages are server-rendered to HTML. The default build ships no client JavaScript. Display ads default to off. AdSense is injected only when `displayAd.provider` is `adsense` and `clientId` matches `ca-pub-` plus digits. Ezoic is a named provider with a placeholder and no script in v0.1. The claim slot is a link (usually `mailto:`), not a form. This engine does not collect leads.

Theme tokens in the niche config are written as inline CSS variables and beat `src/theme.css`. Slot components may import `@sitekit/manifest`. The manifest is build data, not a client bundle.

## Versioning

Tag `v0.1.0` is the contract above. A site that needs a new entity or a new gate knob should bump the engine and pin the new tag, rather than forking a page template. `ingest`, `merge`, and `verify` are intentionally unimplemented so a later version can add them without pretending v0.1 already moves data.
