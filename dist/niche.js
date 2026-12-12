import { parseISODate } from './dates.js';
import { METHODS } from './types.js';
export const PROVENANCE_FIELDS = [
    { key: 'value', label: 'Value', type: 'string', provenance: false },
    { key: 'src', label: 'Sources', type: 'stringList', provenance: false },
    { key: 'verified_at', label: 'Verified at', type: 'date', provenance: false },
    { key: 'method', label: 'Method', type: 'enum', values: METHODS, provenance: false },
];
export const DEFAULT_GATES = {
    t1: {
        minAttributes: 8,
        minIndependentSources: 2,
        ownerConfirmedSatisfies: true,
        maxVerifiedAgeDays: 180,
        requireDistinctive: true,
        distinctiveMinChars: 40,
    },
    t2: {
        minAttributes: 15,
        requireFieldNote: true,
        fieldNoteMinChars: 80,
        minFactFaqs: 3,
        factAnswerMinChars: 40,
    },
    categoryHub: { minT1Listings: 5 },
    geoHub: { minT1Listings: 3 },
    categoryGeo: { minT1Listings: 3, requireReviewedIntro: true, introMinChars: 80 },
    brand: { minProducts: 1 },
    product: { minAttributes: 3, minIndependentSources: 1, minDescriptionChars: 80 },
    guide: { minBodyChars: 400, requireReview: true, minSteps: 2 },
    event: { minSummaryChars: 40 },
    faq: { minItems: 3, minAnswerChars: 40 },
    staleNoindexDays: 365,
};
export const DEFAULT_URLS = {
    listings: '/listings',
    categories: '/categories',
    places: '/places',
    browse: '/browse',
    brands: '/brands',
    products: '/products',
    guides: '/guides',
    events: '/events',
    faq: '/faq',
};
export const DEFAULT_MONETIZATION = {
    affiliate: {
        enabled: true,
        disclosure: 'Some links are affiliate links. If you buy through them, we may earn a commission at no extra cost to you.',
    },
    displayAd: { enabled: false, provider: 'none' },
    featured: { enabled: true },
    claim: { enabled: false, href: '', label: 'Suggest a correction' },
};
export const DEFAULT_THEME = {
    colorBg: '#f7f5ee',
    colorSurface: '#ffffff',
    colorInk: '#1c231e',
    colorMuted: '#5a635c',
    colorLine: '#e4dfd2',
    colorAccent: '#123524',
    colorAccentInk: '#f7f5ee',
    colorBrass: '#b59044',
    colorWarn: '#8a3412',
    fontSerif: '"Iowan Old Style", Palatino, Georgia, serif',
    fontSans: 'system-ui, sans-serif',
};
const HEX = /^#[0-9a-fA-F]{6}$/;
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const PATH = /^\/[a-z0-9/-]*$/;
function badTheme(value) {
    return /[;{}<>]/.test(value);
}
function requireInt(errors, label, value) {
    if (!Number.isInteger(value) || value < 0) {
        errors.push(`${label} must be a non-negative integer`);
    }
}
function checkAttr(errors, key, def) {
    if (!def || typeof def !== 'object') {
        errors.push(`attribute ${key} is missing a definition`);
        return;
    }
    if (!def.label?.trim())
        errors.push(`attribute ${key} needs a label`);
    if (def.type === 'enum' && (!def.values || def.values.length === 0)) {
        errors.push(`attribute ${key} enum needs values`);
    }
    if (def.type === 'hours' || def.type === 'boolean' || def.type === 'stringList')
        return;
    if (!['string', 'number', 'boolean', 'enum', 'stringList', 'hours'].includes(def.type)) {
        errors.push(`attribute ${key} has an unknown type`);
    }
}
export const attr = {
    string(options) {
        return { type: 'string', ...options };
    },
    number(options) {
        return { type: 'number', ...options };
    },
    boolean(options) {
        return { type: 'boolean', ...options };
    },
    enum(values, options) {
        return { type: 'enum', values, label: options.label };
    },
    stringList(options) {
        return { type: 'stringList', ...options };
    },
    hours(options) {
        return { type: 'hours', ...options };
    },
};
export function defineNiche(input) {
    const errors = [];
    if (!SLUG.test(input.id ?? ''))
        errors.push('id must be a lowercase slug');
    if (!input.name?.trim())
        errors.push('name is required');
    if (!input.site?.name?.trim())
        errors.push('site.name is required');
    if (!input.site?.description?.trim())
        errors.push('site.description is required');
    if (!input.site?.locale?.trim())
        errors.push('site.locale is required');
    if (!input.site?.owner?.trim())
        errors.push('site.owner is required');
    try {
        const url = new URL(input.site?.url ?? '');
        if (url.protocol !== 'http:' && url.protocol !== 'https:')
            errors.push('site.url must be http(s)');
        if (url.pathname !== '/' && url.pathname !== '')
            errors.push('site.url must be an origin, without a path');
        if (url.search || url.hash)
            errors.push('site.url must not include a query or hash');
    }
    catch {
        errors.push('site.url must be an absolute origin');
    }
    if (!input.home?.headline?.trim())
        errors.push('home.headline is required');
    if ((input.home?.lede?.trim().length ?? 0) < 80) {
        errors.push('home.lede must be at least 80 characters so the home page is not thin');
    }
    if (!input.listingProfiles?.length)
        errors.push('listingProfiles needs at least one of dealer or venue');
    for (const profile of input.listingProfiles ?? []) {
        if (profile !== 'dealer' && profile !== 'venue')
            errors.push(`unknown listing profile ${profile}`);
    }
    if (input.clock && !parseISODate(input.clock))
        errors.push('clock must be YYYY-MM-DD');
    const listingAttrs = input.attributes?.listing ?? {};
    const productAttrs = input.attributes?.product ?? {};
    for (const [key, def] of Object.entries(listingAttrs))
        checkAttr(errors, `listing.${key}`, def);
    for (const [key, def] of Object.entries(productAttrs))
        checkAttr(errors, `product.${key}`, def);
    const facets = input.facets ?? [];
    const facetIds = new Set();
    for (const facet of facets) {
        if (!SLUG.test(facet.id))
            errors.push(`facet id ${facet.id} must be a slug`);
        if (facetIds.has(facet.id))
            errors.push(`duplicate facet id ${facet.id}`);
        facetIds.add(facet.id);
        const table = facet.entity === 'listing' ? listingAttrs : facet.entity === 'product' ? productAttrs : undefined;
        if (!table)
            errors.push(`facet ${facet.id} entity must be listing or product`);
        else if (!table[facet.attribute]) {
            errors.push(`facet ${facet.id} uses undeclared ${facet.entity} attribute ${facet.attribute}`);
        }
    }
    const gates = {
        t1: { ...DEFAULT_GATES.t1, ...input.gates?.t1 },
        t2: { ...DEFAULT_GATES.t2, ...input.gates?.t2 },
        categoryHub: { ...DEFAULT_GATES.categoryHub, ...input.gates?.categoryHub },
        geoHub: { ...DEFAULT_GATES.geoHub, ...input.gates?.geoHub },
        categoryGeo: { ...DEFAULT_GATES.categoryGeo, ...input.gates?.categoryGeo },
        brand: { ...DEFAULT_GATES.brand, ...input.gates?.brand },
        product: { ...DEFAULT_GATES.product, ...input.gates?.product },
        guide: { ...DEFAULT_GATES.guide, ...input.gates?.guide },
        event: { ...DEFAULT_GATES.event, ...input.gates?.event },
        faq: { ...DEFAULT_GATES.faq, ...input.gates?.faq },
        staleNoindexDays: input.gates?.staleNoindexDays ?? DEFAULT_GATES.staleNoindexDays,
    };
    requireInt(errors, 'gates.t1.minAttributes', gates.t1.minAttributes);
    requireInt(errors, 'gates.t2.minAttributes', gates.t2.minAttributes);
    requireInt(errors, 'gates.categoryHub.minT1Listings', gates.categoryHub.minT1Listings);
    requireInt(errors, 'gates.geoHub.minT1Listings', gates.geoHub.minT1Listings);
    requireInt(errors, 'gates.categoryGeo.minT1Listings', gates.categoryGeo.minT1Listings);
    requireInt(errors, 'gates.staleNoindexDays', gates.staleNoindexDays);
    requireInt(errors, 'gates.t1.maxVerifiedAgeDays', gates.t1.maxVerifiedAgeDays);
    if (gates.t2.minAttributes < gates.t1.minAttributes) {
        errors.push('gates.t2.minAttributes must be greater than or equal to gates.t1.minAttributes');
    }
    const urls = { ...DEFAULT_URLS, ...input.urls };
    for (const [key, value] of Object.entries(urls)) {
        if (!PATH.test(value) || value.endsWith('/')) {
            errors.push(`urls.${key} must be an absolute path without a trailing slash`);
        }
    }
    const theme = { ...DEFAULT_THEME, ...input.theme };
    for (const key of ['colorBg', 'colorSurface', 'colorInk', 'colorMuted', 'colorLine', 'colorAccent', 'colorAccentInk', 'colorBrass', 'colorWarn']) {
        if (!HEX.test(theme[key]))
            errors.push(`theme.${key} must be a #rrggbb color`);
    }
    if (badTheme(theme.fontSerif) || badTheme(theme.fontSans)) {
        errors.push('theme fonts cannot include ; { } < >');
    }
    const monetization = {
        affiliate: { ...DEFAULT_MONETIZATION.affiliate, ...input.monetization?.affiliate },
        displayAd: { ...DEFAULT_MONETIZATION.displayAd, ...input.monetization?.displayAd },
        featured: { ...DEFAULT_MONETIZATION.featured, ...input.monetization?.featured },
        claim: { ...DEFAULT_MONETIZATION.claim, ...input.monetization?.claim },
    };
    if (monetization.affiliate.enabled && monetization.affiliate.disclosure.trim().length < 20) {
        errors.push('monetization.affiliate.disclosure is too short');
    }
    if (monetization.displayAd.provider === 'adsense' && monetization.displayAd.clientId) {
        if (!/^ca-pub-\d+$/.test(monetization.displayAd.clientId)) {
            errors.push('displayAd.clientId must look like ca-pub-123');
        }
    }
    if (!['none', 'adsense', 'ezoic'].includes(monetization.displayAd.provider)) {
        errors.push('displayAd.provider must be none, adsense, or ezoic');
    }
    if (errors.length > 0) {
        throw new Error(`defineNiche:\n${errors.map((error) => `- ${error}`).join('\n')}`);
    }
    const origin = new URL(input.site.url).origin;
    return {
        ...input,
        sitekit: true,
        site: {
            name: input.site.name,
            url: origin,
            description: input.site.description,
            locale: input.site.locale,
            owner: input.site.owner,
            fixture: input.site.fixture ?? false,
        },
        attributes: { listing: listingAttrs, product: productAttrs },
        facets,
        gates,
        monetization,
        urls,
        theme,
        layout: input.layout ?? {},
    };
}
export function isResolvedNiche(value) {
    return typeof value === 'object' && value !== null && 'sitekit' in value && value.sitekit === true;
}
export function formFields(niche, entity) {
    const table = niche.attributes[entity];
    return Object.entries(table).map(([key, def]) => {
        const field = {
            key,
            label: def.label,
            type: def.type,
            provenance: true,
        };
        if (def.unit)
            field.unit = def.unit;
        if (def.values)
            field.values = def.values;
        return field;
    });
}
//# sourceMappingURL=niche.js.map