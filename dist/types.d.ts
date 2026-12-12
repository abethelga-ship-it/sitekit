export declare const METHODS: readonly ["owner-confirmed", "source-confirmed", "hand-researched", "osm"];
export type Method = (typeof METHODS)[number];
export type ListingProfile = 'dealer' | 'venue';
export type ListingStatus = 'open' | 'closed' | 'temporarily-closed';
export type Tier = 'T0' | 'T1' | 'T2' | 'n/a';
export type Outcome = 'publish' | 'noindex' | 'tombstone' | 'omit';
export type EntityKind = 'listing' | 'product' | 'guide' | 'event' | 'category' | 'place' | 'category-place' | 'brand' | 'faq';
export type PageKind = 'home' | 'listing' | 'category' | 'place' | 'category-place' | 'brand' | 'product' | 'guide' | 'event' | 'faq';
export type AttrType = 'string' | 'number' | 'boolean' | 'enum' | 'stringList' | 'hours';
export interface AttrDef {
    type: AttrType;
    label: string;
    unit?: string;
    minLength?: number;
    maxLength?: number;
    min?: number;
    max?: number;
    values?: readonly string[];
}
export interface Attributed<T = unknown> {
    value: T;
    src: string[];
    verified_at: string;
    method: Method;
}
export interface HoursSpan {
    day: 'Monday' | 'Tuesday' | 'Wednesday' | 'Thursday' | 'Friday' | 'Saturday' | 'Sunday';
    opens: string;
    closes: string;
}
export interface FieldNote {
    text: string;
    reviewed_by: string;
    reviewed_at: string;
}
export interface ListingFaq {
    id: string;
    question: string;
    answer: string;
    fact_ids: string[];
}
export interface Source {
    id: string;
    url: string;
    retrieved_at: string;
    license: string;
    title?: string;
    publisher?: string;
}
export interface Listing {
    id: string;
    slug: string;
    name: string;
    profile: ListingProfile;
    status: ListingStatus;
    categories: string[];
    places: string[];
    brand?: string;
    distinctive?: string;
    field_note?: FieldNote;
    faqs: ListingFaq[];
    featured: boolean;
    attributes: Record<string, Attributed>;
}
export interface Category {
    id: string;
    slug: string;
    name: string;
    summary: string;
}
export interface Place {
    id: string;
    slug: string;
    name: string;
    summary: string;
    region?: string;
    country?: string;
}
export interface Brand {
    id: string;
    slug: string;
    name: string;
    summary: string;
    url?: string;
}
export interface Product {
    id: string;
    slug: string;
    name: string;
    brand: string;
    description: string;
    draft: boolean;
    distinctive?: string;
    image?: string;
    mpn?: string;
    sku?: string;
    faqs: ListingFaq[];
    attributes: Record<string, Attributed>;
}
export interface Offer {
    id: string;
    label: string;
    url: string;
    merchant?: string;
    price?: string;
    regularPrice?: string;
    saleEndsAt?: string;
    priceCurrency?: string;
    availability?: 'InStock' | 'OutOfStock' | 'PreOrder';
    relates_to: {
        type: 'product' | 'listing';
        id: string;
    };
}
export interface EventRecord {
    id: string;
    slug: string;
    name: string;
    summary: string;
    start: string;
    end?: string;
    place?: string;
    draft: boolean;
}
export interface SiteFaq {
    id: string;
    question: string;
    answer: string;
}
export interface Intro {
    id: string;
    category: string;
    place: string;
    intro: string;
    reviewed_by: string;
    reviewed_at: string;
}
export type GuideKind = 'article' | 'howto';
export interface GuideStep {
    name: string;
    text: string;
}
export interface GuideFaq {
    question: string;
    answer: string;
}
export interface Guide {
    id: string;
    slug: string;
    title: string;
    description: string;
    kind: GuideKind;
    draft: boolean;
    reviewed_by?: string;
    reviewed_at?: string;
    author_type?: 'Person' | 'Organization';
    image?: string;
    faqs: GuideFaq[];
    steps: GuideStep[];
    related_products: string[];
    body: string;
    file: string;
}
export interface FacetDef {
    id: string;
    entity: 'listing' | 'product';
    attribute: string;
    label: string;
}
export interface GateT1 {
    minAttributes: number;
    minIndependentSources: number;
    ownerConfirmedSatisfies: boolean;
    maxVerifiedAgeDays: number;
    requireDistinctive: boolean;
    distinctiveMinChars: number;
}
export interface GateT2 {
    minAttributes: number;
    requireFieldNote: boolean;
    fieldNoteMinChars: number;
    minFactFaqs: number;
    factAnswerMinChars: number;
}
export interface GateHub {
    minT1Listings: number;
}
export interface GateCategoryGeo extends GateHub {
    requireReviewedIntro: boolean;
    introMinChars: number;
}
export interface GateBrand {
    minProducts: number;
}
export interface GateProduct {
    minAttributes: number;
    minIndependentSources: number;
    minDescriptionChars: number;
}
export interface GateGuide {
    minBodyChars: number;
    requireReview: boolean;
    minSteps: number;
}
export interface GateEvent {
    minSummaryChars: number;
}
export interface GateFaq {
    minItems: number;
    minAnswerChars: number;
}
export interface Gates {
    t1: GateT1;
    t2: GateT2;
    categoryHub: GateHub;
    geoHub: GateHub;
    categoryGeo: GateCategoryGeo;
    brand: GateBrand;
    product: GateProduct;
    guide: GateGuide;
    event: GateEvent;
    faq: GateFaq;
    staleNoindexDays: number;
}
export interface UrlPaths {
    listings: string;
    categories: string;
    places: string;
    browse: string;
    brands: string;
    products: string;
    guides: string;
    events: string;
    faq: string;
}
export interface Monetization {
    affiliate: {
        enabled: boolean;
        disclosure: string;
    };
    displayAd: {
        enabled: boolean;
        provider: 'none' | 'adsense' | 'ezoic';
        clientId?: string;
    };
    featured: {
        enabled: boolean;
    };
    claim: {
        enabled: boolean;
        href: string;
        label: string;
    };
}
export interface ThemeTokens {
    colorBg: string;
    colorSurface: string;
    colorInk: string;
    colorMuted: string;
    colorLine: string;
    colorAccent: string;
    colorAccentInk: string;
    colorBrass: string;
    colorWarn: string;
    fontSerif: string;
    fontSans: string;
}
export interface SiteInfo {
    name: string;
    url: string;
    description: string;
    locale: string;
    owner: string;
    fixture: boolean;
}
export interface HomeInfo {
    headline: string;
    lede: string;
}
export interface LayoutOptions {
    homeCustom?: boolean;
    productHideFacts?: boolean;
}
export interface NicheInput {
    id: string;
    name: string;
    site: Omit<SiteInfo, 'fixture'> & {
        fixture?: boolean;
    };
    home: HomeInfo;
    listingProfiles: ListingProfile[];
    attributes?: {
        listing?: Record<string, AttrDef>;
        product?: Record<string, AttrDef>;
    };
    facets?: FacetDef[];
    gates?: Partial<{
        t1: Partial<GateT1>;
        t2: Partial<GateT2>;
        categoryHub: Partial<GateHub>;
        geoHub: Partial<GateHub>;
        categoryGeo: Partial<GateCategoryGeo>;
        brand: Partial<GateBrand>;
        product: Partial<GateProduct>;
        guide: Partial<GateGuide>;
        event: Partial<GateEvent>;
        faq: Partial<GateFaq>;
        staleNoindexDays: number;
    }>;
    monetization?: {
        affiliate?: Partial<Monetization['affiliate']>;
        displayAd?: Partial<Monetization['displayAd']>;
        featured?: Partial<Monetization['featured']>;
        claim?: Partial<Monetization['claim']>;
    };
    urls?: Partial<UrlPaths>;
    theme?: Partial<ThemeTokens>;
    layout?: LayoutOptions;
    /** Fixed UTC date (YYYY-MM-DD) for reproducible fixture builds. Omit in production. */
    clock?: string;
}
export interface ResolvedNiche extends NicheInput {
    sitekit: true;
    site: SiteInfo;
    attributes: {
        listing: Record<string, AttrDef>;
        product: Record<string, AttrDef>;
    };
    facets: FacetDef[];
    gates: Gates;
    monetization: Monetization;
    urls: UrlPaths;
    theme: ThemeTokens;
    layout: LayoutOptions;
    clock?: string;
}
export interface Issue {
    level: 'error' | 'warning';
    code: string;
    message: string;
    path?: string;
}
export interface Reason {
    code: string;
    message: string;
}
export interface GateDecision {
    entity: EntityKind;
    id: string;
    slug: string;
    tier: Tier;
    outcome: Outcome;
    reasons: Reason[];
}
export interface StaleFact {
    entity: string;
    id: string;
    attribute: string;
    verified_at: string;
    ageDays: number;
}
export interface Orphan {
    code: string;
    message: string;
    path?: string;
}
export interface LoadedSite {
    root: string;
    configPath: string;
    niche: ResolvedNiche;
    now: string;
    sources: Source[];
    listings: Listing[];
    categories: Category[];
    places: Place[];
    brands: Brand[];
    products: Product[];
    offers: Offer[];
    events: EventRecord[];
    faqs: SiteFaq[];
    intros: Intro[];
    guides: Guide[];
    issues: Issue[];
    files: string[];
}
export interface Evaluation {
    now: string;
    decisions: GateDecision[];
    staleFacts: StaleFact[];
    orphans: Orphan[];
}
export interface Crumb {
    name: string;
    path: string;
}
export interface FactView {
    label: string;
    value: string;
}
export interface SourceView {
    id: string;
    url: string;
    title?: string;
    retrievedAt: string;
    license: string;
}
export interface OfferView {
    label: string;
    url: string;
    merchant?: string;
    price?: string;
    regularPrice?: string;
    saleEndsAt?: string;
    priceCurrency?: string;
}
export interface ListItemView {
    title: string;
    path: string;
    summary: string;
    meta?: string;
}
export interface GroupView {
    label: string;
    items: ListItemView[];
}
export interface PublicPage {
    kind: PageKind;
    id: string;
    slug: string;
    path: string;
    params: Record<string, string>;
    title: string;
    description: string;
    canonical: string;
    ogType?: 'website' | 'article';
    outcome: Exclude<Outcome, 'omit'>;
    noindex: boolean;
    tombstone: boolean;
    lastmod: string;
    breadcrumbs: Crumb[];
    jsonLd: Record<string, unknown>[];
    profile?: ListingProfile;
    status?: ListingStatus;
    tier?: Tier;
    distinctive?: string;
    image?: string;
    fieldNote?: {
        text: string;
        reviewedBy: string;
        reviewedAt: string;
    };
    facts: FactView[];
    sources: SourceView[];
    faqs: {
        question: string;
        answer: string;
    }[];
    offers: OfferView[];
    bodyHtml?: string;
    bodyText?: string;
    steps: GuideStep[];
    items: ListItemView[];
    groups: GroupView[];
    introHtml?: string;
    reviewedBy?: string;
    reviewedAt?: string;
    related: {
        label: string;
        path: string;
    }[];
    showDisclosure: boolean;
    featured: ListItemView[];
}
export interface Manifest {
    generatedAt: string;
    site: SiteInfo;
    theme: ThemeTokens;
    layout?: LayoutOptions;
    monetization: {
        disclosure: string;
        affiliateEnabled: boolean;
        claimHref: string;
        claimLabel: string;
        claimEnabled: boolean;
        showAd: boolean;
        adProvider: string;
        adsenseClient?: string;
    };
    nav: {
        label: string;
        path: string;
    }[];
    pages: PublicPage[];
}
export interface FormField {
    key: string;
    label: string;
    type: AttrType | 'date' | 'stringList';
    unit?: string;
    values?: readonly string[];
    /** Every niche attribute is stored as { value, src, verified_at, method }. */
    provenance: boolean;
}
export interface BuildArtifacts {
    sitemapXml: string;
    robotsTxt: string;
    llmsTxt: string;
    llmsFullTxt: string;
    /** Present when any page is noindex or a 410 tombstone. */
    workerJs?: string;
}
