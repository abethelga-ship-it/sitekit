import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { buildArtifacts, buildManifest, evaluateSite, loadSite } from '../dist/index.js';

const root = fileURLToPath(new URL('../examples/minimal/', import.meta.url));

describe('fixture site', () => {
  it('validates and gates the made-up home golf niche', async () => {
    const site = await loadSite(root);
    const errors = site.issues.filter((issue) => issue.level === 'error');
    assert.deepEqual(errors, []);
    assert.ok(site.issues.some((issue) => issue.code === 'unused_source'));
    assert.ok(site.issues.some((issue) => issue.code === 'clock'));

    const evaluation = evaluateSite(site);
    const outcome = (entity: string, slug: string) =>
      evaluation.decisions.find((item) => item.entity === entity && item.slug === slug);

    assert.equal(outcome('listing', 'fairway-lab')?.outcome, 'publish');
    assert.equal(outcome('listing', 'fairway-lab')?.tier, 'T2');
    assert.equal(outcome('listing', 'cedar-screen')?.tier, 'T1');
    assert.equal(outcome('listing', 'launch-desk')?.outcome, 'publish');
    assert.equal(outcome('listing', 'empty-bay')?.outcome, 'omit');
    assert.equal(outcome('listing', 'closed-clubhouse')?.outcome, 'tombstone');
    assert.equal(outcome('listing', 'old-catalog')?.outcome, 'omit');
    assert.equal(outcome('category', 'indoor-simulators')?.outcome, 'publish');
    assert.equal(outcome('category', 'putting-greens')?.outcome, 'omit');
    assert.equal(outcome('place', 'dayton-oh')?.outcome, 'publish');
    assert.equal(outcome('place', 'springfield-oh')?.outcome, 'omit');
    assert.equal(outcome('category-place', 'indoor-simulators--dayton-oh')?.outcome, 'publish');
    assert.equal(outcome('guide', 'budget-a-home-simulator')?.outcome, 'publish');
    assert.equal(outcome('guide', 'aging-net-guide')?.outcome, 'noindex');
    assert.equal(outcome('guide', 'secret-draft')?.outcome, 'omit');
    assert.equal(outcome('guide', 'unreviewed-notes')?.outcome, 'omit');
    assert.equal(outcome('product', 'trackman-io')?.outcome, 'publish');
    assert.equal(outcome('product', 'thin-mat')?.outcome, 'omit');
    assert.equal(outcome('brand', 'fixtureco')?.outcome, 'publish');
    assert.equal(outcome('event', 'fixture-open-house')?.outcome, 'publish');
    assert.equal(outcome('event', 'secret-event')?.outcome, 'omit');
    assert.equal(outcome('faq', 'faq')?.outcome, 'publish');
    assert.ok(evaluation.staleFacts.some((fact) => fact.id === 'lst_old'));

    const manifest = buildManifest(site, evaluation);
    const fairway = manifest.pages.find((page) => page.slug === 'fairway-lab');
    const desk = manifest.pages.find((page) => page.slug === 'launch-desk');
    const guide = manifest.pages.find((page) => page.slug === 'budget-a-home-simulator');
    const product = manifest.pages.find((page) => page.slug === 'trackman-io');
    assert.match(JSON.stringify(fairway?.jsonLd), /SportsActivityLocation/);
    assert.match(JSON.stringify(fairway?.jsonLd), /OpeningHoursSpecification/);
    assert.match(JSON.stringify(fairway?.jsonLd), /GeoCoordinates/);
    assert.match(JSON.stringify(desk?.jsonLd), /"Store"/);
    assert.match(JSON.stringify(guide?.jsonLd), /HowTo/);
    assert.match(JSON.stringify(product?.jsonLd), /Product/);
    assert.equal(fairway?.canonical, 'https://fixture.homegolf.example/listings/fairway-lab/');
    assert.equal(manifest.pages.some((page) => page.slug === 'secret-draft'), false);
    assert.equal(manifest.pages.some((page) => page.slug === 'empty-bay'), false);

    const artifacts = buildArtifacts(manifest);
    assert.match(artifacts.robotsTxt, /sitemap\.xml/);
    assert.match(artifacts.llmsTxt, /Fairway Lab/);
    assert.doesNotMatch(artifacts.llmsTxt, /secret-draft/);
    assert.doesNotMatch(artifacts.llmsTxt, /Empty Bay/);
    assert.match(artifacts.llmsFullTxt, /Ceiling height/);
    assert.doesNotMatch(artifacts.sitemapXml, /closed-clubhouse/);
    assert.doesNotMatch(artifacts.sitemapXml, /aging-net-guide/);
    assert.match(artifacts.sitemapXml, /budget-a-home-simulator/);
    assert.match(artifacts.workerJs ?? '', /410/);
  });
});
