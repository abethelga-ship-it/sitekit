import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { buildManifest, evaluateSite, loadSite } from '../dist/index.js';

const root = fileURLToPath(new URL('../examples/minimal/', import.meta.url));

describe('offer sale expiry and page media propagation', () => {
  it('reverts expired sale offers to regularPrice and keeps active sales', async () => {
    const site = await loadSite(root);
    const product = site.products.find((item) => item.slug === 'trackman-io');
    assert.ok(product);
    product.image = '/gear/trackman-io.webp';
    product.distinctive = 'Overhead ceiling monitor for dedicated 10-foot rooms.';

    site.offers = [
      {
        id: 'off_expired',
        label: 'Check price at Store A',
        url: 'https://example.com/expired',
        merchant: 'Store A',
        price: '1695',
        regularPrice: '2995',
        saleEndsAt: '2026-10-01',
        priceCurrency: 'USD',
        relates_to: { type: 'product', id: product.id },
      },
      {
        id: 'off_active',
        label: 'Check price at Store B',
        url: 'https://example.com/active',
        merchant: 'Store B',
        price: '431.10',
        regularPrice: '479',
        saleEndsAt: '2027-01-01',
        priceCurrency: 'USD',
        relates_to: { type: 'product', id: product.id },
      },
    ];

    const evaluation = evaluateSite(site);
    const manifest = buildManifest(site, evaluation);
    const page = manifest.pages.find((item) => item.slug === 'trackman-io');
    assert.ok(page);
    assert.equal(page.image, '/gear/trackman-io.webp');
    assert.equal(page.distinctive, 'Overhead ceiling monitor for dedicated 10-foot rooms.');

    const expired = page.offers.find((item) => item.merchant === 'Store A');
    assert.equal(expired?.price, '2995');
    assert.equal(expired?.regularPrice, undefined);
    assert.equal(expired?.saleEndsAt, undefined);

    const active = page.offers.find((item) => item.merchant === 'Store B');
    assert.equal(active?.price, '431.10');
    assert.equal(active?.regularPrice, '479');
    assert.equal(active?.saleEndsAt, '2027-01-01');

    // Product JSON-LD should also reflect the reverted price for the expired offer
    const productLd = JSON.stringify(page.jsonLd);
    assert.match(productLd, /"price":"2995"/);
    assert.doesNotMatch(productLd, /"price":"1695"/);
  });
});
