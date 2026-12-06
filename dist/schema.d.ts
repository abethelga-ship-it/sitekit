import type { Brand, Category, EventRecord, Guide, Intro, Issue, Listing, ListingFaq, Offer, Place, Product, ResolvedNiche, SiteFaq, Source } from './types.js';
export interface ParseResult<T> {
    value?: T;
    issues: Issue[];
}
export declare function parseSource(raw: unknown, file: string, now: string): ParseResult<Source>;
export declare function parseListing(raw: unknown, file: string, niche: ResolvedNiche, now: string): ParseResult<Listing>;
export declare function parseCategory(raw: unknown, file: string): ParseResult<Category>;
export declare function parsePlace(raw: unknown, file: string): ParseResult<Place>;
export declare function parseBrand(raw: unknown, file: string): ParseResult<Brand>;
export declare function parseProduct(raw: unknown, file: string, niche: ResolvedNiche, now: string): ParseResult<Product>;
export declare function parseOffer(raw: unknown, file: string): ParseResult<Offer>;
export declare function parseEvent(raw: unknown, file: string, now: string): ParseResult<EventRecord>;
export declare function parseSiteFaq(raw: unknown, file: string): ParseResult<SiteFaq>;
export declare function parseIntro(raw: unknown, file: string, now: string): ParseResult<Intro>;
export declare function parseGuide(raw: unknown, body: string, file: string, now: string): ParseResult<Guide>;
export declare function splitGuide(source: string, file: string): {
    data?: unknown;
    body: string;
    issues: Issue[];
};
export declare function asFaq(faq: ListingFaq): ListingFaq;
