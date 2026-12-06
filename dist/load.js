import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { resolveNow } from './dates.js';
import { isResolvedNiche } from './niche.js';
import { parseBrand, parseCategory, parseEvent, parseGuide, parseIntro, parseListing, parseOffer, parsePlace, parseProduct, parseSiteFaq, parseSource, splitGuide, } from './schema.js';
import { isPresent } from './text.js';
async function exists(file) {
    try {
        await readFile(file);
        return true;
    }
    catch {
        return false;
    }
}
export async function findConfig(root, explicit) {
    if (explicit) {
        const full = path.resolve(root, explicit);
        if (!(await exists(full)))
            throw new Error(`Config not found: ${full}`);
        return full;
    }
    for (const name of ['sitekit.config.ts', 'sitekit.config.mjs', 'sitekit.config.js']) {
        const full = path.join(root, name);
        if (await exists(full))
            return full;
    }
    throw new Error(`No sitekit.config.ts found in ${root}`);
}
export async function importNiche(configPath) {
    const loaded = (await import(pathToFileURL(configPath).href));
    if (!isResolvedNiche(loaded.default)) {
        throw new Error(`${configPath} must default-export defineNiche(...)`);
    }
    return loaded.default;
}
async function readJson(file) {
    const text = await readFile(file, 'utf8');
    try {
        return JSON.parse(text);
    }
    catch {
        throw new Error(`${file}: invalid JSON`);
    }
}
function unwrap(data, file, issues) {
    if (Array.isArray(data))
        return data;
    if (data && typeof data === 'object')
        return [data];
    issues.push({ level: 'error', code: 'schema', path: file, message: 'expected a JSON object or array' });
    return [];
}
async function collectJson(root, name, issues, files) {
    const records = [];
    const single = path.join(root, 'data', `${name}.json`);
    const directory = path.join(root, 'data', name);
    if (await exists(single)) {
        files.push(single);
        try {
            for (const raw of unwrap(await readJson(single), single, issues))
                records.push({ raw, file: single });
        }
        catch (error) {
            issues.push({
                level: 'error',
                code: 'json',
                path: single,
                message: error instanceof Error ? error.message : String(error),
            });
        }
    }
    let names = [];
    try {
        names = (await readdir(directory)).filter((entry) => entry.endsWith('.json')).sort((a, b) => a.localeCompare(b));
    }
    catch {
        names = [];
    }
    for (const name of names) {
        const file = path.join(directory, name);
        files.push(file);
        try {
            for (const raw of unwrap(await readJson(file), file, issues))
                records.push({ raw, file });
        }
        catch (error) {
            issues.push({
                level: 'error',
                code: 'json',
                path: file,
                message: error instanceof Error ? error.message : String(error),
            });
        }
    }
    return records;
}
function unique(issues, kind, rows) {
    const ids = new Set();
    const slugs = new Set();
    for (const row of rows) {
        if (ids.has(row.id)) {
            issues.push({ level: 'error', code: 'duplicate', message: `duplicate ${kind} id ${row.id}` });
        }
        ids.add(row.id);
        if (row.slug) {
            if (slugs.has(row.slug)) {
                issues.push({ level: 'error', code: 'duplicate', message: `duplicate ${kind} slug ${row.slug}` });
            }
            slugs.add(row.slug);
        }
    }
}
export async function loadSite(root, options = {}) {
    const resolvedRoot = path.resolve(root);
    const configPath = await findConfig(resolvedRoot, options.config);
    const niche = await importNiche(configPath);
    const now = resolveNow(niche.clock, options.now);
    const issues = [];
    const files = [configPath];
    if (niche.clock) {
        issues.push({
            level: 'warning',
            code: 'clock',
            message: `clock is fixed at ${niche.clock}. Production sites should omit clock and use the build date.`,
        });
    }
    const take = async (name, parse) => {
        const rows = [];
        for (const record of await collectJson(resolvedRoot, name, issues, files)) {
            const parsed = parse(record.raw, record.file);
            issues.push(...parsed.issues);
            if (parsed.value)
                rows.push(parsed.value);
        }
        return rows;
    };
    const sources = await take('sources', (raw, file) => parseSource(raw, file, now));
    const listings = await take('listings', (raw, file) => parseListing(raw, file, niche, now));
    const categories = await take('categories', (raw, file) => parseCategory(raw, file));
    const places = await take('places', (raw, file) => parsePlace(raw, file));
    const brands = await take('brands', (raw, file) => parseBrand(raw, file));
    const products = await take('products', (raw, file) => parseProduct(raw, file, niche, now));
    const offers = await take('offers', (raw, file) => parseOffer(raw, file));
    const events = await take('events', (raw, file) => parseEvent(raw, file, now));
    const faqs = await take('faqs', (raw, file) => parseSiteFaq(raw, file));
    const intros = await take('intros', (raw, file) => parseIntro(raw, file, now));
    const guides = await loadGuides(resolvedRoot, now, issues, files);
    unique(issues, 'source', sources);
    unique(issues, 'listing', listings);
    unique(issues, 'category', categories);
    unique(issues, 'place', places);
    unique(issues, 'brand', brands);
    unique(issues, 'product', products);
    unique(issues, 'offer', offers);
    unique(issues, 'event', events);
    unique(issues, 'faq', faqs);
    unique(issues, 'intro', intros);
    unique(issues, 'guide', guides);
    relate(issues, {
        sources,
        listings,
        categories,
        places,
        brands,
        products,
        offers,
        events,
        intros,
        guides,
    });
    return {
        root: resolvedRoot,
        configPath,
        niche,
        now,
        sources,
        listings,
        categories,
        places,
        brands,
        products,
        offers,
        events,
        faqs,
        intros,
        guides,
        issues,
        files,
    };
}
async function loadGuides(root, now, issues, files) {
    const directory = path.join(root, 'content', 'guides');
    let names = [];
    try {
        names = (await readdir(directory)).filter((entry) => entry.endsWith('.md')).sort((a, b) => a.localeCompare(b));
    }
    catch {
        return [];
    }
    const guides = [];
    for (const name of names) {
        const file = path.join(directory, name);
        files.push(file);
        const text = await readFile(file, 'utf8');
        const split = splitGuide(text, file);
        issues.push(...split.issues);
        if (!split.data)
            continue;
        const parsed = parseGuide(split.data, split.body, file, now);
        issues.push(...parsed.issues);
        if (parsed.value)
            guides.push(parsed.value);
    }
    return guides;
}
function relate(issues, data) {
    const sourceIds = new Set(data.sources.map((source) => source.id));
    const categoryIds = new Set(data.categories.map((category) => category.id));
    const placeIds = new Set(data.places.map((place) => place.id));
    const brandIds = new Set(data.brands.map((brand) => brand.id));
    const productIds = new Set(data.products.map((product) => product.id));
    const listingIds = new Set(data.listings.map((listing) => listing.id));
    const usedSources = new Set();
    const noteSource = (id, label) => {
        if (!sourceIds.has(id)) {
            issues.push({ level: 'error', code: 'missing_source', message: `${label} cites missing source ${id}` });
            return;
        }
        usedSources.add(id);
    };
    for (const listing of data.listings) {
        for (const category of listing.categories) {
            if (!categoryIds.has(category)) {
                issues.push({
                    level: 'error',
                    code: 'missing_category',
                    message: `listing ${listing.id} cites missing category ${category}`,
                });
            }
        }
        for (const place of listing.places) {
            if (!placeIds.has(place)) {
                issues.push({
                    level: 'error',
                    code: 'missing_place',
                    message: `listing ${listing.id} cites missing place ${place}`,
                });
            }
        }
        if (listing.brand && !brandIds.has(listing.brand)) {
            issues.push({
                level: 'error',
                code: 'missing_brand',
                message: `listing ${listing.id} cites missing brand ${listing.brand}`,
            });
        }
        for (const [key, attributed] of Object.entries(listing.attributes)) {
            for (const source of attributed.src)
                noteSource(source, `listing ${listing.id} ${key}`);
        }
        for (const faq of listing.faqs) {
            for (const fact of faq.fact_ids) {
                if (!listing.attributes[fact]) {
                    issues.push({
                        level: 'warning',
                        code: 'missing_fact',
                        message: `listing ${listing.id} FAQ ${faq.id} cites missing fact ${fact}`,
                    });
                }
            }
        }
        if (listing.profile === 'venue') {
            const lat = listing.attributes.latitude?.value;
            const lng = listing.attributes.longitude?.value;
            if (!isPresent(lat) || !isPresent(lng)) {
                issues.push({
                    level: 'warning',
                    code: 'venue_missing_geo',
                    message: `venue ${listing.id} has no latitude and longitude`,
                });
            }
        }
        if (listing.profile === 'dealer') {
            const showroom = listing.attributes.showroom?.value;
            const area = listing.attributes.serviceArea?.value;
            if (!isPresent(showroom) && !isPresent(area)) {
                issues.push({
                    level: 'warning',
                    code: 'dealer_missing_area',
                    message: `dealer ${listing.id} has neither showroom nor serviceArea`,
                });
            }
        }
    }
    for (const product of data.products) {
        if (!brandIds.has(product.brand)) {
            issues.push({
                level: 'error',
                code: 'missing_brand',
                message: `product ${product.id} cites missing brand ${product.brand}`,
            });
        }
        for (const [key, attributed] of Object.entries(product.attributes)) {
            for (const source of attributed.src)
                noteSource(source, `product ${product.id} ${key}`);
        }
    }
    for (const offer of data.offers) {
        const ids = offer.relates_to.type === 'product' ? productIds : listingIds;
        if (!ids.has(offer.relates_to.id)) {
            issues.push({
                level: 'error',
                code: 'missing_offer_target',
                message: `offer ${offer.id} cites missing ${offer.relates_to.type} ${offer.relates_to.id}`,
            });
        }
    }
    for (const event of data.events) {
        if (event.place && !placeIds.has(event.place)) {
            issues.push({
                level: 'error',
                code: 'missing_place',
                message: `event ${event.id} cites missing place ${event.place}`,
            });
        }
    }
    for (const intro of data.intros) {
        if (!categoryIds.has(intro.category)) {
            issues.push({
                level: 'error',
                code: 'dangling_intro',
                message: `intro ${intro.id} cites missing category ${intro.category}`,
            });
        }
        if (!placeIds.has(intro.place)) {
            issues.push({
                level: 'error',
                code: 'dangling_intro',
                message: `intro ${intro.id} cites missing place ${intro.place}`,
            });
        }
    }
    for (const guide of data.guides) {
        for (const product of guide.related_products) {
            if (!productIds.has(product)) {
                issues.push({
                    level: 'error',
                    code: 'missing_product',
                    message: `guide ${guide.id} cites missing product ${product}`,
                });
            }
        }
    }
    for (const source of data.sources) {
        if (!usedSources.has(source.id)) {
            issues.push({
                level: 'warning',
                code: 'unused_source',
                message: `source ${source.id} is not cited by any attribute`,
            });
        }
    }
}
//# sourceMappingURL=load.js.map