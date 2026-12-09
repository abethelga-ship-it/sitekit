import type { BuildArtifacts, Crumb, Guide, Listing, Manifest, Offer, Product, PublicPage } from './types.js';
export declare function pagePath(base: string, ...slugs: string[]): string;
export declare function absoluteUrl(origin: string, path: string): string;
export declare function breadcrumbLd(origin: string, crumbs: Crumb[]): Record<string, unknown>;
export declare function faqLd(faqs: {
    question: string;
    answer: string;
}[]): Record<string, unknown> | undefined;
export declare function itemListLd(name: string, url: string, items: {
    title: string;
    path: string;
}[], origin: string): Record<string, unknown>;
export declare function listingJsonLd(input: {
    listing: Listing;
    canonical: string;
    labels: Map<string, string>;
}): Record<string, unknown>;
export declare function productJsonLd(input: {
    product: Product;
    canonical: string;
    brandName: string;
    offers: Offer[];
    origin?: string;
}): Record<string, unknown>;
export declare function guideJsonLd(guide: Guide, canonical: string, publisher: string, origin: string): Record<string, unknown>;
export declare function eventJsonLd(input: {
    name: string;
    summary: string;
    start: string;
    end?: string;
    canonical: string;
    placeName?: string;
}): Record<string, unknown>;
export declare function sitemapXml(origin: string, pages: PublicPage[]): string;
export declare function robotsTxt(origin: string): string;
export declare function llmsTxt(manifest: Manifest): string;
export declare function llmsFullTxt(manifest: Manifest): string;
export declare function cloudflareWorkerSource(pages: PublicPage[]): string | undefined;
export declare function buildArtifacts(manifest: Manifest): BuildArtifacts;
