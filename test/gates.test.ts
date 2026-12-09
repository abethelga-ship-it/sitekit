import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  attr,
  buildArtifacts,
  buildManifest,
  defineNiche,
  evaluateSite,
  formFields,
} from '../dist/index.js';
import type { Attributed, Listing, LoadedSite, ResolvedNiche, Source } from '../dist/index.js';

const NOW = '2026-12-06';

function attributes(count: number): ResolvedNiche['attributes']['listing'] {
  const listing: ResolvedNiche['attributes']['listing'] = {};
  for (let index = 0; index < count; index += 1) {
    listing[`a${index}`] = attr.string({ label: `A${index}` });
  }
  return listing;
}

function niche(gates?: Parameters<typeof defineNiche>[0]['gates']): ResolvedNiche {
  return defineNiche({
    id: 'unit',
    name: 'Unit',
    clock: NOW,
    site: {
      name: 'Unit',
      url: 'https://unit.example',
      description: 'Unit niche for gate tests.',
      locale: 'en-US',
      owner: 'Tester',
    },
    home: {
      headline: 'Unit home',
      lede: 'A long enough lede for the unit niche home page so defineNiche accepts the fixture and the sentence keeps going onward.',
    },
    listingProfiles: ['dealer', 'venue'],
    attributes: { listing: attributes(16) },
    gates,
  });
}

function fact(
  value: string,
  src: string[],
  verified_at = '2026-11-01',
  method: Attributed['method'] = 'source-confirmed',
): Attributed<string> {
  return { value, src, verified_at, method };
}

function listing(partial: Partial<Listing> & Pick<Listing, 'id' | 'slug'>): Listing {
  return {
    name: partial.slug,
    profile: 'venue',
    status: 'open',
    categories: ['cat'],
    places: ['place'],
    faqs: [],
    featured: false,
    distinctive: 'A human-written distinctive line that is clearly longer than forty characters.',
    attributes: {},
    ...partial,
  };
}

function sources(): Source[] {
  return [
    { id: 's1', url: 'https://a.example/1', retrieved_at: '2026-11-01', license: 'fixture' },
    { id: 's2', url: 'https://b.example/2', retrieved_at: '2026-11-01', license: 'fixture' },
    { id: 'same', url: 'https://a.example/other', retrieved_at: '2026-11-01', license: 'fixture' },
  ];
}

function loaded(partial: {
  niche?: ResolvedNiche;
  listings?: Listing[];
  categories?: LoadedSite['categories'];
  places?: LoadedSite['places'];
  intros?: LoadedSite['intros'];
  guides?: LoadedSite['guides'];
  products?: LoadedSite['products'];
  brands?: LoadedSite['brands'];
}): LoadedSite {
  return {
    root: '/tmp/unit',
    configPath: '/tmp/unit/sitekit.config.ts',
    niche: partial.niche ?? niche(),
    now: NOW,
    sources: sources(),
    listings: partial.listings ?? [],
    categories: partial.categories ?? [],
    places: partial.places ?? [],
    brands: partial.brands ?? [],
    products: partial.products ?? [],
    offers: [],
    events: [],
    faqs: [],
    intros: partial.intros ?? [],
    guides: partial.guides ?? [],
    issues: [],
    files: [],
  };
}

function filled(count: number, src: string[] = ['s1', 's2'], method?: Attributed['method']): Record<string, Attributed> {
  const attributes: Record<string, Attributed> = {};
  for (let index = 0; index < count; index += 1) {
    attributes[`a${index}`] = fact(`v${index}`, src, '2026-11-01', method ?? 'source-confirmed');
  }
  return attributes;
}

function find(site: LoadedSite, entity: string, slug: string) {
  const decision = evaluateSite(site).decisions.find((item) => item.entity === entity && item.slug === slug);
  assert.ok(decision, `${entity} ${slug}`);
  return decision;
}

describe('default gates', () => {
  it('uses the published thresholds', () => {
    const resolved = niche();
    assert.equal(resolved.gates.t1.minAttributes, 8);
    assert.equal(resolved.gates.t1.minIndependentSources, 2);
    assert.equal(resolved.gates.t1.maxVerifiedAgeDays, 180);
    assert.equal(resolved.gates.t2.minAttributes, 15);
    assert.equal(resolved.gates.t2.minFactFaqs, 3);
    assert.equal(resolved.gates.categoryHub.minT1Listings, 5);
    assert.equal(resolved.gates.geoHub.minT1Listings, 3);
    assert.equal(resolved.gates.categoryGeo.minT1Listings, 3);
    assert.equal(resolved.gates.categoryGeo.requireReviewedIntro, true);
    assert.equal(resolved.gates.staleNoindexDays, 365);
  });

  it('derives form fields from the attribute schema', () => {
    const resolved = niche();
    const fields = formFields(resolved, 'listing');
    assert.equal(fields.length, 16);
    assert.equal(fields[0]?.key, 'a0');
    assert.equal(fields[0]?.provenance, true);
    assert.equal(fields[0]?.label, 'A0');
  });
});

describe('listing tiers', () => {
  it('publishes T1 with 8 fresh attributes and two hosts', () => {
    const decision = find(
      loaded({
        listings: [listing({ id: 'l', slug: 'ok', attributes: filled(8) })],
      }),
      'listing',
      'ok',
    );
    assert.equal(decision.tier, 'T1');
    assert.equal(decision.outcome, 'publish');
  });

  it('omits a listing one attribute short of T1', () => {
    const decision = find(
      loaded({ listings: [listing({ id: 'l', slug: 'short', attributes: filled(7) })] }),
      'listing',
      'short',
    );
    assert.equal(decision.tier, 'T0');
    assert.equal(decision.outcome, 'omit');
    assert.ok(decision.reasons.some((reason) => reason.code === 'attributes'));
  });

  it('accepts one owner-confirmed attribute in place of two sources', () => {
    const decision = find(
      loaded({
        listings: [
          listing({
            id: 'l',
            slug: 'owner',
            attributes: filled(8, ['s1'], 'owner-confirmed'),
          }),
        ],
      }),
      'listing',
      'owner',
    );
    assert.equal(decision.outcome, 'publish');
  });

  it('does not treat two pages on the same host as independent', () => {
    const decision = find(
      loaded({
        listings: [listing({ id: 'l', slug: 'same-host', attributes: filled(8, ['s1', 'same']) })],
      }),
      'listing',
      'same-host',
    );
    assert.equal(decision.outcome, 'omit');
    assert.ok(decision.reasons.some((reason) => reason.code === 'sources'));
  });

  it('requires a distinctive line', () => {
    const decision = find(
      loaded({
        listings: [listing({ id: 'l', slug: 'plain', distinctive: 'too short', attributes: filled(8) })],
      }),
      'listing',
      'plain',
    );
    assert.equal(decision.outcome, 'omit');
    assert.ok(decision.reasons.some((reason) => reason.code === 'distinctive'));
  });

  it('drops facts older than 180 days out of the T1 count', () => {
    const decision = find(
      loaded({
        listings: [
          listing({
            id: 'l',
            slug: 'stale',
            attributes: filled(8, ['s1', 's2']).a0
              ? Object.fromEntries(
                  Object.entries(filled(8)).map(([key, value]) => [key, { ...value, verified_at: '2026-01-01' }]),
                )
              : {},
          }),
        ],
      }),
      'listing',
      'stale',
    );
    assert.equal(decision.outcome, 'omit');
    assert.ok(decision.reasons.some((reason) => reason.code === 'freshness'));
  });

  it('reaches T2 with a field note and three fact FAQs', () => {
    const attributes = filled(15);
    const decision = find(
      loaded({
        listings: [
          listing({
            id: 'l',
            slug: 'rich',
            attributes,
            field_note: {
              text: 'A reviewed field note that is long enough to count toward T2 and describes the visit.',
              reviewed_by: 'Editor',
              reviewed_at: '2026-11-01',
            },
            faqs: [0, 1, 2].map((index) => ({
              id: `f${index}`,
              question: `Question ${index} about the record?`,
              answer: 'This answer cites a real attribute and is longer than the configured minimum.',
              fact_ids: [`a${index}`],
            })),
          }),
        ],
      }),
      'listing',
      'rich',
    );
    assert.equal(decision.tier, 'T2');
    assert.equal(decision.outcome, 'publish');
  });

  it('does not count a FAQ that cites a missing fact', () => {
    const decision = find(
      loaded({
        listings: [
          listing({
            id: 'l',
            slug: 'faq',
            attributes: filled(15),
            field_note: {
              text: 'A reviewed field note that is long enough to count toward T2 and describes the visit.',
              reviewed_by: 'Editor',
              reviewed_at: '2026-11-01',
            },
            faqs: [0, 1, 2].map((index) => ({
              id: `f${index}`,
              question: `Question ${index} about the record?`,
              answer: 'This answer is long enough but the third one cites an attribute that is not on the listing.',
              fact_ids: [index === 2 ? 'missing' : `a${index}`],
            })),
          }),
        ],
      }),
      'listing',
      'faq',
    );
    assert.equal(decision.tier, 'T1');
  });

  it('tombstones a closed listing that meets the structural bar', () => {
    const decision = find(
      loaded({
        listings: [listing({ id: 'l', slug: 'closed', status: 'closed', attributes: filled(8) })],
      }),
      'listing',
      'closed',
    );
    assert.equal(decision.outcome, 'tombstone');
  });

  it('noindexes a fresh-enough listing once the noindex window is shorter than the T1 window', () => {
    const decision = find(
      loaded({
        niche: niche({ t1: { maxVerifiedAgeDays: 180 }, staleNoindexDays: 30 }),
        listings: [listing({ id: 'l', slug: 'aging', attributes: filled(8) })],
      }),
      'listing',
      'aging',
    );
    assert.equal(decision.tier, 'T1');
    assert.equal(decision.outcome, 'noindex');
  });
});

describe('hubs, guides, and artifacts', () => {
  it('generates a category hub only at five indexable T1 listings', () => {
    const listings = [0, 1, 2, 3].map((index) =>
      listing({ id: `l${index}`, slug: `l${index}`, attributes: filled(8) }),
    );
    assert.equal(find(loaded({ listings, categories: [category()] }), 'category', 'sims').outcome, 'omit');
    listings.push(listing({ id: 'l4', slug: 'l4', attributes: filled(8) }));
    assert.equal(find(loaded({ listings, categories: [category()] }), 'category', 'sims').outcome, 'publish');
  });

  it('requires a reviewed intro on category × place pages', () => {
    const listings = [0, 1, 2].map((index) => listing({ id: `l${index}`, slug: `l${index}`, attributes: filled(8) }));
    const base = {
      listings,
      categories: [category()],
      places: [{ id: 'place', slug: 'dayton', name: 'Dayton', summary: 'A place summary that is present.' }],
    };
    assert.equal(find(loaded(base), 'category-place', 'sims--dayton').outcome, 'omit');
    const withIntro = loaded({
      ...base,
      intros: [
        {
          id: 'intro',
          category: 'cat',
          place: 'place',
          intro: 'A reviewed intro long enough to unlock the category and place page for this fixture pair of records.',
          reviewed_by: 'Editor',
          reviewed_at: '2026-11-01',
        },
      ],
    });
    assert.equal(find(withIntro, 'category-place', 'sims--dayton').outcome, 'publish');
  });

  it('never publishes a draft guide and noindexes a stale review', () => {
    const body = 'x'.repeat(400);
    const site = loaded({
      guides: [
        {
          id: 'g1',
          slug: 'draft',
          title: 'Draft',
          description: 'Draft guide description for the test.',
          kind: 'article',
          draft: true,
          reviewed_by: 'Editor',
          reviewed_at: '2026-11-01',
          faqs: [],
          steps: [],
          related_products: [],
          body,
          file: 'draft.md',
        },
        {
          id: 'g2',
          slug: 'old',
          title: 'Old',
          description: 'Old guide description for the test.',
          kind: 'article',
          draft: false,
          reviewed_by: 'Editor',
          reviewed_at: '2024-01-01',
          faqs: [],
          steps: [],
          related_products: [],
          body,
          file: 'old.md',
        },
      ],
    });
    assert.equal(find(site, 'guide', 'draft').outcome, 'omit');
    assert.equal(find(site, 'guide', 'old').outcome, 'noindex');
  });

  it('emits product image/mpn, Organization guide author, guide FAQs in @graph, and stable brand/home lastmod', () => {
    const customNiche = defineNiche({
      id: 'unit',
      name: 'Unit',
      clock: NOW,
      site: {
        name: 'Unit',
        url: 'https://unit.example',
        description: 'Unit niche.',
        locale: 'en-US',
        owner: 'Tester',
      },
      home: {
        headline: 'Unit home',
        lede: 'A long enough lede for the unit niche home page so defineNiche accepts the fixture and keeps going onward.',
      },
      listingProfiles: ['venue'],
      attributes: {
        product: {
          a0: attr.string({ label: 'A0' }),
          a1: attr.string({ label: 'A1' }),
          a2: attr.string({ label: 'A2' }),
        },
      },
      layout: { homeCustom: true, productHideFacts: true },
    });
    const site = loaded({
      niche: customNiche,
      brands: [{ id: 'b1', slug: 'acme', name: 'Acme', summary: 'Acme brand summary for testing.' }],
      products: [
        {
          id: 'p1',
          slug: 'acme-one',
          name: 'Acme One',
          brand: 'b1',
          description: 'A long product description that exceeds eighty characters easily for the sitekit product gate.',
          distinctive: 'Short distinctive summary for Acme One.',
          image: '/gear/acme-one.webp',
          mpn: 'ACM-001',
          draft: false,
          faqs: [],
          attributes: {
            a0: fact('v0', ['s1'], '2026-11-15'),
            a1: fact('v1', ['s1'], '2026-11-15'),
            a2: fact('v2', ['s1'], '2026-11-15'),
          },
        },
      ],
      guides: [
        {
          id: 'g1',
          slug: 'test-guide',
          title: 'Test guide',
          description: 'A test guide description.',
          kind: 'article',
          draft: false,
          reviewed_by: 'Unit',
          reviewed_at: '2026-11-20',
          author_type: 'Organization',
          image: '/og/guides/test-guide.png',
          faqs: [{ question: 'Does it work?', answer: 'Yes, it works.' }],
          steps: [],
          related_products: [],
          body: 'x'.repeat(420),
          file: 'test-guide.md',
        },
      ],
    });
    const manifest = buildManifest(site, evaluateSite(site));
    assert.equal(manifest.layout?.homeCustom, true);
    assert.equal(manifest.layout?.productHideFacts, true);
    const home = manifest.pages.find((p) => p.kind === 'home');
    const brand = manifest.pages.find((p) => p.kind === 'brand');
    const product = manifest.pages.find((p) => p.kind === 'product');
    const guide = manifest.pages.find((p) => p.kind === 'guide');
    assert.equal(brand?.lastmod, '2026-11-15');
    assert.equal(home?.lastmod, '2026-11-20');
    const productLd = JSON.stringify(product?.jsonLd);
    assert.match(productLd, /"image":"https:\/\/unit\.example\/gear\/acme-one\.webp"/);
    assert.match(productLd, /"mpn":"ACM-001"/);
    const guideLd = JSON.stringify(guide?.jsonLd);
    assert.match(guideLd, /"author":\{"@type":"Organization","name":"Unit"/);
    assert.match(guideLd, /"image":"https:\/\/unit\.example\/og\/guides\/test-guide\.png"/);
    assert.match(guideLd, /"FAQPage"/);
  });

  it('keeps tombstones and noindex pages out of the sitemap and emits a 410 worker', () => {
    const fresh = Object.fromEntries(
      Object.entries(filled(8)).map(([key, value]) => [key, { ...value, verified_at: '2026-12-01' }]),
    );
    const site = loaded({
      listings: [
        listing({ id: 'open', slug: 'open', attributes: fresh }),
        listing({ id: 'closed', slug: 'closed', status: 'closed', attributes: fresh }),
      ],
      niche: niche({ staleNoindexDays: 30 }),
    });
    site.listings.push(listing({ id: 'aging', slug: 'aging', attributes: filled(8) }));
    const manifest = buildManifest(site, evaluateSite(site));
    const artifacts = buildArtifacts(manifest);
    assert.match(artifacts.sitemapXml, /\/listings\/open\//);
    assert.doesNotMatch(artifacts.sitemapXml, /closed/);
    assert.doesNotMatch(artifacts.sitemapXml, /aging/);
    assert.match(artifacts.llmsTxt, /open/);
    assert.doesNotMatch(artifacts.llmsTxt, /closed/);
    assert.ok(artifacts.workerJs);
    assert.match(artifacts.workerJs, /410/);
    assert.match(artifacts.workerJs, /\/listings\/closed\//);
    const venue = manifest.pages.find((page) => page.slug === 'open');
    const types = JSON.stringify(venue?.jsonLd);
    assert.match(types, /SportsActivityLocation/);
    assert.match(types, /openingHoursSpecification|BreadcrumbList/);
    const dealerSite = loaded({
      listings: [
        listing({
          id: 'dealer',
          slug: 'dealer',
          profile: 'dealer',
          attributes: {
            ...filled(8),
            showroom: fact('Front room', ['s1'], '2026-11-01', 'owner-confirmed'),
          },
        }),
      ],
    });
    const dealerManifest = buildManifest(dealerSite, evaluateSite(dealerSite));
    assert.match(JSON.stringify(dealerManifest.pages[1]?.jsonLd ?? dealerManifest.pages), /Store/);
  });
});

function category(): LoadedSite['categories'][number] {
  return { id: 'cat', slug: 'sims', name: 'Sims', summary: 'A category summary that is present.' };
}
