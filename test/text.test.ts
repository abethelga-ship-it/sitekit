import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { renderMarkdown } from '../dist/index.js';
import { metaDescription } from '../dist/text.js';

describe('markdown', () => {
  it('escapes raw html and drops unsafe links', () => {
    const html = renderMarkdown('# Title\n\n<script>alert(1)</script>\n\n[ok](https://example.com/a) [bad](javascript:alert(1))\n');
    assert.match(html, /<h2>Title<\/h2>/);
    assert.match(html, /&lt;script&gt;/);
    assert.doesNotMatch(html, /<script>/);
    assert.match(html, /href="https:\/\/example.com\/a"/);
    assert.doesNotMatch(html, /nofollow/);
    assert.doesNotMatch(html, /javascript:/);
  });

  it('renders GFM pipe tables as semantic HTML tables', () => {
    const html = renderMarkdown('| Monitor | Ceiling |\n| --- | --- |\n| R10 | 8 ft |\n| Mevo+ | 9 ft |\n');
    assert.match(html, /<table class="sk-table hg-table">/);
    assert.match(html, /<thead><tr><th scope="col">Monitor<\/th><th scope="col">Ceiling<\/th><\/tr><\/thead>/);
    assert.match(html, /<th scope="row" data-label="Monitor">R10<\/th><td data-label="Ceiling">8 ft<\/td>/);
  });

  it('avoids double punctuation before ellipsis in metaDescription', () => {
    const text = 'The R50 sits beside the tee and brings a 10-inch screen. Extra words push this past the limit.';
    const trimmed = metaDescription(text, 62);
    assert.doesNotMatch(trimmed, /\.\u2026/);
    assert.ok(trimmed.endsWith('…'));
  });
});
