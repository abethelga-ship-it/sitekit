import { attr, defineNiche } from 'sitekit';

/**
 * Fixture niche. Every record under data/ and content/ is invented.
 * Thresholds are lower than the production defaults so the fixture stays small.
 * Production sites should omit `gates` and `clock`.
 */
export default defineNiche({
  id: 'fixture-fairway',
  name: 'Fixture Fairway',
  clock: '2026-12-06',
  site: {
    name: 'Fixture Fairway',
    url: 'https://fixture.homegolf.example',
    description: 'A fake home-golf directory used to prove the sitekit engine. No listing here is real.',
    locale: 'en-US',
    owner: 'Fixture Editor',
    fixture: true,
  },
  home: {
    headline: 'Home golf, as a fixture',
    lede:
      'Fixture Fairway is a made-up home golf directory. It exists so the engine can build listings, guides, and product pages without pretending any of them are real businesses.',
  },
  listingProfiles: ['dealer', 'venue'],
  attributes: {
    listing: {
      ceiling_height_ft: attr.number({ label: 'Ceiling height', unit: 'ft', min: 0 }),
      screen_size_in: attr.number({ label: 'Screen size', unit: 'in', min: 0 }),
      launch_monitor: attr.string({ label: 'Launch monitor' }),
      bay_count: attr.number({ label: 'Bays', min: 1 }),
      streetAddress: attr.string({ label: 'Street' }),
      addressLocality: attr.string({ label: 'City' }),
      addressRegion: attr.string({ label: 'Region' }),
      postalCode: attr.string({ label: 'Postal code' }),
      addressCountry: attr.string({ label: 'Country' }),
      telephone: attr.string({ label: 'Phone' }),
      website: attr.string({ label: 'Website' }),
      latitude: attr.number({ label: 'Latitude' }),
      longitude: attr.number({ label: 'Longitude' }),
      openingHours: attr.hours({ label: 'Hours' }),
      showroom: attr.string({ label: 'Showroom' }),
      serviceArea: attr.string({ label: 'Service area' }),
    },
    product: {
      msrp_usd: attr.number({ label: 'MSRP', unit: 'USD', min: 0 }),
      release_year: attr.number({ label: 'Release year' }),
    },
  },
  facets: [
    { id: 'launch-monitor', entity: 'listing', attribute: 'launch_monitor', label: 'Launch monitor' },
    { id: 'bays', entity: 'listing', attribute: 'bay_count', label: 'Bays' },
  ],
  gates: {
    t1: { minAttributes: 4, distinctiveMinChars: 40 },
    t2: { minAttributes: 6, fieldNoteMinChars: 40, minFactFaqs: 3, factAnswerMinChars: 40 },
    categoryHub: { minT1Listings: 3 },
    geoHub: { minT1Listings: 2 },
    categoryGeo: { minT1Listings: 2, introMinChars: 80 },
    product: { minAttributes: 2, minDescriptionChars: 40 },
    guide: { minBodyChars: 80 },
  },
  monetization: {
    affiliate: {
      enabled: true,
      disclosure: 'Fixture disclosure: these affiliate links are invented and go nowhere real.',
    },
    displayAd: { enabled: false, provider: 'none' },
    featured: { enabled: true },
    claim: {
      enabled: true,
      href: 'mailto:editor@fixture.homegolf.example?subject=Fixture%20listing',
      label: 'Suggest a correction',
    },
  },
  theme: {
    colorAccent: '#0f6b3c',
  },
});
