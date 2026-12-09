import type { AttrDef } from './types.js';
export declare function escapeHtml(value: string): string;
export declare function plainParagraphs(value: string): string;
export declare function metaDescription(value: string, max?: number): string;
export declare function isPresent(value: unknown): boolean;
export declare function displayValue(def: AttrDef, value: unknown): string;
/**
 * A small Markdown subset: headings, paragraphs, lists, GFM pipe tables, fenced code, links, emphasis.
 * Raw HTML is escaped. Non-http(s) links are left as text.
 */
export declare function renderMarkdown(source: string): string;
export declare function safeJsonLd(value: unknown): string;
