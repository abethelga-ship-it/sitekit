# Changelog

## 0.1.0 — 2026-12-06

First cut of the shared engine.

- `defineNiche()` with listing, category, brand, product, guide, faq, offer, place, and event records.
- Provenance on every attribute: `src`, `verified_at`, `method`.
- Dealer (`Store`) and venue (`SportsActivityLocation` + `LocalBusiness`) profiles.
- Quality gates for T0 / T1 / T2, hubs, drafts, noindex, and closed tombstones. Thresholds come from the niche config.
- Static Astro build: clean URLs, JSON-LD, canonical tags, sitemap, robots, `llms.txt`, `llms-full.txt`.
- Affiliate disclosure and `rel="sponsored nofollow"` on offer links. Display ads and claim are slots; lead forms are not included.
- CLI: `validate`, `gate`, `build`, `report`. `ingest`, `merge`, and `verify` are stubs.
- `examples/minimal` fixture site, built in CI.
