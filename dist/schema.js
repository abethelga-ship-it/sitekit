import { z } from 'zod';
import { parseISODate } from './dates.js';
import { isPresent } from './text.js';
const slug = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'must be a lowercase slug');
const dateString = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'expected YYYY-MM-DD');
const method = z.enum(['owner-confirmed', 'source-confirmed', 'hand-researched', 'osm']);
const attributedSchema = z.strictObject({
    value: z.unknown(),
    src: z.array(z.string().min(1)).min(1),
    verified_at: dateString,
    method,
});
const faqSchema = z.strictObject({
    id: z.string().min(1),
    question: z.string().min(1),
    answer: z.string().min(1),
    fact_ids: z.array(z.string().min(1)).min(1),
});
const listingSchema = z.strictObject({
    id: z.string().min(1),
    slug,
    name: z.string().min(1),
    profile: z.enum(['dealer', 'venue']),
    status: z.enum(['open', 'closed', 'temporarily-closed']),
    categories: z.array(z.string().min(1)).min(1),
    places: z.array(z.string().min(1)).min(1),
    brand: z.string().min(1).optional(),
    distinctive: z.string().optional(),
    field_note: z
        .strictObject({
        text: z.string(),
        reviewed_by: z.string(),
        reviewed_at: dateString,
    })
        .optional(),
    faqs: z.array(faqSchema).optional(),
    featured: z.boolean().optional(),
    fixture: z.boolean().optional(),
    attributes: z.record(z.string(), attributedSchema).optional(),
});
const sourceSchema = z.strictObject({
    id: z.string().min(1),
    url: z.string().url(),
    retrieved_at: dateString,
    license: z.string().min(1),
    title: z.string().min(1).optional(),
    publisher: z.string().min(1).optional(),
    fixture: z.boolean().optional(),
});
const categorySchema = z.strictObject({
    id: z.string().min(1),
    slug,
    name: z.string().min(1),
    summary: z.string().min(1),
    fixture: z.boolean().optional(),
});
const placeSchema = z.strictObject({
    id: z.string().min(1),
    slug,
    name: z.string().min(1),
    summary: z.string().min(1),
    region: z.string().min(1).optional(),
    country: z.string().min(1).optional(),
    fixture: z.boolean().optional(),
});
const brandSchema = z.strictObject({
    id: z.string().min(1),
    slug,
    name: z.string().min(1),
    summary: z.string().min(1),
    url: z.string().url().optional(),
    fixture: z.boolean().optional(),
});
const productSchema = z.strictObject({
    id: z.string().min(1),
    slug,
    name: z.string().min(1),
    brand: z.string().min(1),
    description: z.string(),
    draft: z.boolean().optional(),
    distinctive: z.string().optional(),
    image: z.string().min(1).optional(),
    mpn: z.string().min(1).optional(),
    sku: z.string().min(1).optional(),
    faqs: z.array(faqSchema).optional(),
    fixture: z.boolean().optional(),
    attributes: z.record(z.string(), attributedSchema).optional(),
});
const offerSchema = z.strictObject({
    id: z.string().min(1),
    label: z.string().min(1),
    url: z.string().url(),
    merchant: z.string().min(1).optional(),
    price: z.string().min(1).optional(),
    regularPrice: z.string().min(1).optional(),
    saleEndsAt: dateString.optional(),
    priceCurrency: z.string().regex(/^[A-Z]{3}$/).optional(),
    availability: z.enum(['InStock', 'OutOfStock', 'PreOrder']).optional(),
    relates_to: z.strictObject({
        type: z.enum(['product', 'listing']),
        id: z.string().min(1),
    }),
    fixture: z.boolean().optional(),
});
const eventSchema = z.strictObject({
    id: z.string().min(1),
    slug,
    name: z.string().min(1),
    summary: z.string(),
    start: dateString,
    end: dateString.optional(),
    place: z.string().min(1).optional(),
    draft: z.boolean().optional(),
    fixture: z.boolean().optional(),
});
const siteFaqSchema = z.strictObject({
    id: z.string().min(1),
    question: z.string().min(1),
    answer: z.string().min(1),
    fixture: z.boolean().optional(),
});
const introSchema = z.strictObject({
    id: z.string().min(1),
    category: z.string().min(1),
    place: z.string().min(1),
    intro: z.string(),
    reviewed_by: z.string(),
    reviewed_at: dateString,
    fixture: z.boolean().optional(),
});
const guideSchema = z.strictObject({
    id: z.string().min(1),
    slug,
    title: z.string().min(1),
    description: z.string().min(1),
    kind: z.enum(['article', 'howto']),
    draft: z.boolean().optional(),
    reviewed_by: z.string().min(1).optional(),
    reviewed_at: dateString.optional(),
    author_type: z.enum(['Person', 'Organization']).optional(),
    image: z.string().min(1).optional(),
    faqs: z
        .array(z.strictObject({
        question: z.string().min(1),
        answer: z.string().min(1),
    }))
        .optional(),
    steps: z
        .array(z.strictObject({
        name: z.string().min(1),
        text: z.string().min(1),
    }))
        .optional(),
    related_products: z.array(z.string().min(1)).optional(),
    fixture: z.boolean().optional(),
});
const hoursSchema = z
    .array(z.strictObject({
    day: z.enum(['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']),
    opens: z.string().regex(/^\d{2}:\d{2}$/),
    closes: z.string().regex(/^\d{2}:\d{2}$/),
}))
    .min(1);
function zodIssues(error, file) {
    return error.issues.map((issue) => ({
        level: 'error',
        code: 'schema',
        path: file,
        message: `${issue.path.join('.') || '(root)'}: ${issue.message}`,
    }));
}
function checkDate(issues, file, label, value, now) {
    if (!parseISODate(value)) {
        issues.push({ level: 'error', code: 'date', path: file, message: `${label} is not a real calendar date` });
        return;
    }
    if (value > now) {
        issues.push({
            level: 'error',
            code: 'future_date',
            path: file,
            message: `${label} ${value} is after the build date ${now}`,
        });
    }
}
function valueSchema(def) {
    switch (def.type) {
        case 'string': {
            let schema = z.string();
            if (def.minLength !== undefined)
                schema = schema.min(def.minLength);
            if (def.maxLength !== undefined)
                schema = schema.max(def.maxLength);
            return schema;
        }
        case 'number': {
            let schema = z.number().finite();
            if (def.min !== undefined)
                schema = schema.min(def.min);
            if (def.max !== undefined)
                schema = schema.max(def.max);
            return schema;
        }
        case 'boolean':
            return z.boolean();
        case 'enum':
            return z.enum(def.values ?? []);
        case 'stringList':
            return z.array(z.string().min(1)).min(1);
        case 'hours':
            return hoursSchema;
        default:
            return z.never();
    }
}
function checkAttributes(issues, file, defs, attributes, now) {
    const parsed = {};
    for (const [key, attributed] of Object.entries(attributes ?? {})) {
        const def = defs[key];
        if (!def) {
            issues.push({
                level: 'error',
                code: 'unknown_attribute',
                path: file,
                message: `attribute ${key} is not in the niche schema`,
            });
            continue;
        }
        checkDate(issues, file, `attributes.${key}.verified_at`, attributed.verified_at, now);
        const result = valueSchema(def).safeParse(attributed.value);
        if (!result.success) {
            issues.push({
                level: 'error',
                code: 'attribute_value',
                path: file,
                message: `attributes.${key}.value: ${result.error.issues.map((item) => item.message).join('; ')}`,
            });
            continue;
        }
        if (!isPresent(result.data)) {
            issues.push({
                level: 'error',
                code: 'attribute_value',
                path: file,
                message: `attributes.${key}.value is empty`,
            });
            continue;
        }
        parsed[key] = { ...attributed, value: result.data };
    }
    return parsed;
}
function parseOne(schema, raw, file) {
    const result = schema.safeParse(raw);
    if (!result.success)
        return { issues: zodIssues(result.error, file) };
    return { value: result.data, issues: [] };
}
export function parseSource(raw, file, now) {
    const parsed = parseOne(sourceSchema, raw, file);
    if (!parsed.value)
        return { issues: parsed.issues };
    const issues = [...parsed.issues];
    let url;
    try {
        url = new URL(parsed.value.url);
    }
    catch {
        issues.push({ level: 'error', code: 'source_url', path: file, message: 'source url is invalid' });
        return { issues };
    }
    if (url.protocol !== 'http:' && url.protocol !== 'https:') {
        issues.push({ level: 'error', code: 'source_url', path: file, message: 'source url must be http(s)' });
    }
    checkDate(issues, file, 'retrieved_at', parsed.value.retrieved_at, now);
    if (issues.some((issue) => issue.level === 'error'))
        return { issues };
    const source = {
        id: parsed.value.id,
        url: parsed.value.url,
        retrieved_at: parsed.value.retrieved_at,
        license: parsed.value.license,
    };
    if (parsed.value.title)
        source.title = parsed.value.title;
    if (parsed.value.publisher)
        source.publisher = parsed.value.publisher;
    return { value: source, issues };
}
export function parseListing(raw, file, niche, now) {
    const parsed = parseOne(listingSchema, raw, file);
    if (!parsed.value)
        return { issues: parsed.issues };
    const issues = [...parsed.issues];
    if (!niche.listingProfiles.includes(parsed.value.profile)) {
        issues.push({
            level: 'error',
            code: 'profile',
            path: file,
            message: `profile ${parsed.value.profile} is not enabled for this niche`,
        });
    }
    if (parsed.value.field_note) {
        checkDate(issues, file, 'field_note.reviewed_at', parsed.value.field_note.reviewed_at, now);
    }
    const attributes = checkAttributes(issues, file, niche.attributes.listing, parsed.value.attributes, now);
    if (issues.some((issue) => issue.level === 'error'))
        return { issues };
    const listing = {
        id: parsed.value.id,
        slug: parsed.value.slug,
        name: parsed.value.name,
        profile: parsed.value.profile,
        status: parsed.value.status,
        categories: parsed.value.categories,
        places: parsed.value.places,
        faqs: parsed.value.faqs ?? [],
        featured: parsed.value.featured ?? false,
        attributes,
    };
    if (parsed.value.brand)
        listing.brand = parsed.value.brand;
    if (parsed.value.distinctive)
        listing.distinctive = parsed.value.distinctive;
    if (parsed.value.field_note)
        listing.field_note = parsed.value.field_note;
    return { value: listing, issues };
}
export function parseCategory(raw, file) {
    const parsed = parseOne(categorySchema, raw, file);
    if (!parsed.value)
        return { issues: parsed.issues };
    return {
        value: {
            id: parsed.value.id,
            slug: parsed.value.slug,
            name: parsed.value.name,
            summary: parsed.value.summary,
        },
        issues: parsed.issues,
    };
}
export function parsePlace(raw, file) {
    const parsed = parseOne(placeSchema, raw, file);
    if (!parsed.value)
        return { issues: parsed.issues };
    const place = {
        id: parsed.value.id,
        slug: parsed.value.slug,
        name: parsed.value.name,
        summary: parsed.value.summary,
    };
    if (parsed.value.region)
        place.region = parsed.value.region;
    if (parsed.value.country)
        place.country = parsed.value.country;
    return { value: place, issues: parsed.issues };
}
export function parseBrand(raw, file) {
    const parsed = parseOne(brandSchema, raw, file);
    if (!parsed.value)
        return { issues: parsed.issues };
    const brand = {
        id: parsed.value.id,
        slug: parsed.value.slug,
        name: parsed.value.name,
        summary: parsed.value.summary,
    };
    if (parsed.value.url)
        brand.url = parsed.value.url;
    return { value: brand, issues: parsed.issues };
}
export function parseProduct(raw, file, niche, now) {
    const parsed = parseOne(productSchema, raw, file);
    if (!parsed.value)
        return { issues: parsed.issues };
    const issues = [...parsed.issues];
    const attributes = checkAttributes(issues, file, niche.attributes.product, parsed.value.attributes, now);
    if (issues.some((issue) => issue.level === 'error'))
        return { issues };
    const product = {
        id: parsed.value.id,
        slug: parsed.value.slug,
        name: parsed.value.name,
        brand: parsed.value.brand,
        description: parsed.value.description,
        draft: parsed.value.draft ?? false,
        faqs: parsed.value.faqs ?? [],
        attributes,
    };
    if (parsed.value.distinctive)
        product.distinctive = parsed.value.distinctive;
    if (parsed.value.image)
        product.image = parsed.value.image;
    if (parsed.value.mpn)
        product.mpn = parsed.value.mpn;
    if (parsed.value.sku)
        product.sku = parsed.value.sku;
    return { value: product, issues };
}
export function parseOffer(raw, file) {
    const parsed = parseOne(offerSchema, raw, file);
    if (!parsed.value)
        return { issues: parsed.issues };
    const issues = [...parsed.issues];
    if (parsed.value.saleEndsAt && !parseISODate(parsed.value.saleEndsAt)) {
        issues.push({ level: 'error', code: 'date', path: file, message: 'saleEndsAt is not a real calendar date' });
    }
    if (issues.some((issue) => issue.level === 'error'))
        return { issues };
    const offer = {
        id: parsed.value.id,
        label: parsed.value.label,
        url: parsed.value.url,
        relates_to: parsed.value.relates_to,
    };
    if (parsed.value.merchant)
        offer.merchant = parsed.value.merchant;
    if (parsed.value.price)
        offer.price = parsed.value.price;
    if (parsed.value.regularPrice)
        offer.regularPrice = parsed.value.regularPrice;
    if (parsed.value.saleEndsAt)
        offer.saleEndsAt = parsed.value.saleEndsAt;
    if (parsed.value.priceCurrency)
        offer.priceCurrency = parsed.value.priceCurrency;
    if (parsed.value.availability)
        offer.availability = parsed.value.availability;
    return { value: offer, issues };
}
export function parseEvent(raw, file, now) {
    const parsed = parseOne(eventSchema, raw, file);
    if (!parsed.value)
        return { issues: parsed.issues };
    const issues = [...parsed.issues];
    if (!parseISODate(parsed.value.start)) {
        issues.push({ level: 'error', code: 'date', path: file, message: 'start is not a real calendar date' });
    }
    if (parsed.value.end) {
        if (!parseISODate(parsed.value.end)) {
            issues.push({ level: 'error', code: 'date', path: file, message: 'end is not a real calendar date' });
        }
        else if (parsed.value.end < parsed.value.start) {
            issues.push({ level: 'error', code: 'date', path: file, message: 'end is before start' });
        }
    }
    if (issues.some((issue) => issue.level === 'error'))
        return { issues };
    const event = {
        id: parsed.value.id,
        slug: parsed.value.slug,
        name: parsed.value.name,
        summary: parsed.value.summary,
        start: parsed.value.start,
        draft: parsed.value.draft ?? false,
    };
    if (parsed.value.end)
        event.end = parsed.value.end;
    if (parsed.value.place)
        event.place = parsed.value.place;
    void now;
    return { value: event, issues };
}
export function parseSiteFaq(raw, file) {
    const parsed = parseOne(siteFaqSchema, raw, file);
    if (!parsed.value)
        return { issues: parsed.issues };
    return {
        value: { id: parsed.value.id, question: parsed.value.question, answer: parsed.value.answer },
        issues: parsed.issues,
    };
}
export function parseIntro(raw, file, now) {
    const parsed = parseOne(introSchema, raw, file);
    if (!parsed.value)
        return { issues: parsed.issues };
    const issues = [...parsed.issues];
    checkDate(issues, file, 'reviewed_at', parsed.value.reviewed_at, now);
    if (issues.some((issue) => issue.level === 'error'))
        return { issues };
    return {
        value: {
            id: parsed.value.id,
            category: parsed.value.category,
            place: parsed.value.place,
            intro: parsed.value.intro,
            reviewed_by: parsed.value.reviewed_by,
            reviewed_at: parsed.value.reviewed_at,
        },
        issues,
    };
}
export function parseGuide(raw, body, file, now) {
    const parsed = parseOne(guideSchema, raw, file);
    if (!parsed.value)
        return { issues: parsed.issues };
    const issues = [...parsed.issues];
    if (parsed.value.reviewed_at)
        checkDate(issues, file, 'reviewed_at', parsed.value.reviewed_at, now);
    if (issues.some((issue) => issue.level === 'error'))
        return { issues };
    const guide = {
        id: parsed.value.id,
        slug: parsed.value.slug,
        title: parsed.value.title,
        description: parsed.value.description,
        kind: parsed.value.kind,
        draft: parsed.value.draft ?? false,
        faqs: parsed.value.faqs ?? [],
        steps: parsed.value.steps ?? [],
        related_products: parsed.value.related_products ?? [],
        body,
        file,
    };
    if (parsed.value.reviewed_by)
        guide.reviewed_by = parsed.value.reviewed_by;
    if (parsed.value.reviewed_at)
        guide.reviewed_at = parsed.value.reviewed_at;
    if (parsed.value.author_type)
        guide.author_type = parsed.value.author_type;
    if (parsed.value.image)
        guide.image = parsed.value.image;
    return { value: guide, issues };
}
export function splitGuide(source, file) {
    const lines = source.replace(/^\uFEFF/, '').replaceAll('\r\n', '\n').split('\n');
    if (lines[0] !== '---json') {
        return {
            body: '',
            issues: [
                {
                    level: 'error',
                    code: 'frontmatter',
                    path: file,
                    message: 'guide must start with a ---json line',
                },
            ],
        };
    }
    const jsonLines = [];
    let index = 1;
    let closed = false;
    for (; index < lines.length; index += 1) {
        if (lines[index] === '---') {
            closed = true;
            index += 1;
            break;
        }
        jsonLines.push(lines[index] ?? '');
    }
    if (!closed) {
        return {
            body: '',
            issues: [{ level: 'error', code: 'frontmatter', path: file, message: 'unterminated ---json frontmatter' }],
        };
    }
    try {
        return { data: JSON.parse(jsonLines.join('\n')), body: lines.slice(index).join('\n'), issues: [] };
    }
    catch {
        return {
            body: '',
            issues: [{ level: 'error', code: 'frontmatter', path: file, message: 'frontmatter is not valid JSON' }],
        };
    }
}
export function asFaq(faq) {
    return faq;
}
//# sourceMappingURL=schema.js.map