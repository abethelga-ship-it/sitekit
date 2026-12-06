import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { renderMarkdown } from '../dist/index.js';

describe('markdown', () => {
  it('escapes raw html and drops unsafe links', () => {
    const html = renderMarkdown('# Title\n\n<script>alert(1)</script>\n\n[ok](https://example.com/a) [bad](javascript:alert(1))\n');
    assert.match(html, /<h2>Title<\/h2>/);
    assert.match(html, /&lt;script&gt;/);
    assert.doesNotMatch(html, /<script>/);
    assert.match(html, /href="https:\/\/example.com\/a"/);
    assert.doesNotMatch(html, /javascript:/);
  });
});
