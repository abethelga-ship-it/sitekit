import { absoluteUrl, breadcrumbLd, eventJsonLd, faqLd, guideJsonLd, itemListLd, listingJsonLd, pagePath, productJsonLd, } from './seo.js';
import { displayValue, isPresent, metaDescription, plainParagraphs, renderMarkdown } from './text.js';
function keyOf(entity, id) {
    return `${entity}:${id}`;
}
function card(title, path, summary, meta) {
    return meta ? { title, path, summary: metaDescription(summary, 140), meta } : { title, path, summary: metaDescription(summary, 140) };
}
function offersFor(site, type, id) {
    return site.offers.filter((offer) => offer.relates_to.type === type && offer.relates_to.id === id);
}
export function buildManifest(site, evaluation) {
    const decisions = new Map();
    for (const item of evaluation.decisions)
        decisions.set(keyOf(item.entity, item.id), item);
    const emitted = (entity, id) => {
        const result = decisions.get(keyOf(entity, id));
        if (!result || result.outcome === 'omit')
            return undefined;
        return result;
    };
    const categoryById = new Map(site.categories.map((category) => [category.id, category]));
    const placeById = new Map(site.places.map((place) => [place.id, place]));
    const brandById = new Map(site.brands.map((brand) => [brand.id, brand]));
    const labels = new Map(Object.entries(site.niche.attributes.listing).map(([key, def]) => [key, def.label]));
    const origin = site.niche.site.url;
    const urls = site.niche.urls;
    const pages = [];
    const listingPath = (slug) => pagePath(urls.listings, slug);
    const categoryPath = (slug) => pagePath(urls.categories, slug);
    const placePath = (slug) => pagePath(urls.places, slug);
    const productPath = (slug) => pagePath(urls.products, slug);
    const guidePath = (slug) => pagePath(urls.guides, slug);
    const brandPath = (slug) => pagePath(urls.brands, slug);
    const eventPath = (slug) => pagePath(urls.events, slug);
    const listingCards = new Map();
    for (const listing of site.listings) {
        const result = emitted('listing', listing.id);
        if (!result || result.outcome !== 'publish')
            continue;
        const place = placeById.get(listing.places[0] ?? '');
        listingCards.set(listing.id, card(listing.name, listingPath(listing.slug), listing.distinctive || listing.name, place?.name ?? listing.profile));
    }
    const homeItems = {
        guides: [],
        products: [],
        categories: [],
        places: [],
        brands: [],
        events: [],
    };
    for (const listing of site.listings) {
        const result = emitted('listing', listing.id);
        if (!result)
            continue;
        const live = (entity, id) => Boolean(emitted(entity, id));
        pages.push(buildListingPage(site, listing, result, {
            origin,
            labels,
            categoryById,
            placeById,
            listingPath,
            categoryPath,
            placePath,
            brandPath,
            live,
        }));
    }
    for (const category of site.categories) {
        const result = emitted('category', category.id);
        if (!result)
            continue;
        const items = site.listings
            .filter((listing) => listing.categories.includes(category.id))
            .map((listing) => listingCards.get(listing.id))
            .filter((item) => Boolean(item));
        const path = categoryPath(category.slug);
        const page = basePage({
            kind: 'category',
            id: category.id,
            slug: category.slug,
            path,
            params: { slug: category.slug },
            title: category.name,
            description: category.summary,
            origin,
            result,
            lastmod: newestListing(site, items) ?? site.now,
            crumbs: [
                { name: site.niche.site.name, path: '/' },
                { name: category.name, path },
            ],
        });
        page.introHtml = plainParagraphs(category.summary);
        page.items = items;
        page.groups = facetGroups(site, site.listings.filter((listing) => listing.categories.includes(category.id) && listingCards.has(listing.id)));
        page.jsonLd.push(itemListLd(category.name, page.canonical, items, origin));
        pages.push(page);
        homeItems.categories.push(card(category.name, path, category.summary));
    }
    for (const place of site.places) {
        const result = emitted('place', place.id);
        if (!result)
            continue;
        const items = site.listings
            .filter((listing) => listing.places.includes(place.id))
            .map((listing) => listingCards.get(listing.id))
            .filter((item) => Boolean(item));
        const path = placePath(place.slug);
        const page = basePage({
            kind: 'place',
            id: place.id,
            slug: place.slug,
            path,
            params: { slug: place.slug },
            title: place.name,
            description: place.summary,
            origin,
            result,
            lastmod: newestListing(site, items) ?? site.now,
            crumbs: [
                { name: site.niche.site.name, path: '/' },
                { name: place.name, path },
            ],
        });
        page.introHtml = plainParagraphs(place.summary);
        page.items = items;
        page.jsonLd.push(itemListLd(place.name, page.canonical, items, origin));
        pages.push(page);
        homeItems.places.push(card(place.name, path, place.summary));
    }
    for (const pair of evaluation.decisions.filter((item) => item.entity === 'category-place' && item.outcome !== 'omit')) {
        const [categoryId, placeId] = pair.id.split('__');
        const category = categoryId ? categoryById.get(categoryId) : undefined;
        const place = placeId ? placeById.get(placeId) : undefined;
        if (!category || !place)
            continue;
        const intro = site.intros.find((item) => item.category === category.id && item.place === place.id);
        const items = site.listings
            .filter((listing) => listing.categories.includes(category.id) && listing.places.includes(place.id))
            .map((listing) => listingCards.get(listing.id))
            .filter((item) => Boolean(item));
        const path = pagePath(urls.browse, category.slug, place.slug);
        const title = `${category.name} in ${place.name}`;
        const description = intro?.intro || `${category.name} around ${place.name}.`;
        const page = basePage({
            kind: 'category-place',
            id: pair.id,
            slug: pair.slug,
            path,
            params: { category: category.slug, place: place.slug },
            title,
            description,
            origin,
            result: pair,
            lastmod: intro?.reviewed_at ?? site.now,
            crumbs: [
                { name: site.niche.site.name, path: '/' },
                { name: place.name, path: placePath(place.slug) },
                { name: category.name, path },
            ],
        });
        if (intro) {
            page.introHtml = plainParagraphs(intro.intro);
            page.reviewedBy = intro.reviewed_by;
            page.reviewedAt = intro.reviewed_at;
        }
        page.items = items;
        page.jsonLd.push(itemListLd(title, page.canonical, items, origin));
        pages.push(page);
    }
    for (const brand of site.brands) {
        const result = emitted('brand', brand.id);
        if (!result)
            continue;
        const brandProducts = site.products.filter((product) => product.brand === brand.id && emitted('product', product.id)?.outcome === 'publish');
        const brandListings = site.listings.filter((listing) => listing.brand === brand.id && listingCards.has(listing.id));
        const items = [
            ...brandProducts.map((product) => card(product.name, productPath(product.slug), product.distinctive || product.description)),
            ...brandListings
                .map((listing) => listingCards.get(listing.id))
                .filter((item) => Boolean(item)),
        ];
        const brandDates = [
            ...brandProducts.map((product) => newestDate(product.attributes)),
            ...brandListings.map((listing) => newestDate(listing.attributes)),
        ].filter((value) => Boolean(value));
        const brandLastmod = brandDates.sort().at(-1) ?? site.now;
        const path = brandPath(brand.slug);
        const page = basePage({
            kind: 'brand',
            id: brand.id,
            slug: brand.slug,
            path,
            params: { slug: brand.slug },
            title: brand.name,
            description: brand.summary,
            origin,
            result,
            lastmod: brandLastmod,
            crumbs: [
                { name: site.niche.site.name, path: '/' },
                { name: brand.name, path },
            ],
        });
        page.introHtml = plainParagraphs(brand.summary);
        page.items = items;
        page.jsonLd.push(itemListLd(brand.name, page.canonical, items, origin));
        pages.push(page);
        homeItems.brands.push(card(brand.name, path, brand.summary));
    }
    for (const product of site.products) {
        const result = emitted('product', product.id);
        if (!result)
            continue;
        const path = productPath(product.slug);
        const brand = brandById.get(product.brand);
        const offers = offersFor(site, 'product', product.id);
        const page = basePage({
            kind: 'product',
            id: product.id,
            slug: product.slug,
            path,
            params: { slug: product.slug },
            title: product.name,
            description: product.distinctive || product.description,
            origin,
            result,
            lastmod: newestDate(product.attributes) ?? site.now,
            crumbs: [
                { name: site.niche.site.name, path: '/' },
                ...(brand && emitted('brand', brand.id) ? [{ name: brand.name, path: brandPath(brand.slug) }] : []),
                { name: product.name, path },
            ],
        });
        const resolvedOffers = offers.map((offer) => resolveOffer(offer, site.now));
        if (product.distinctive)
            page.distinctive = product.distinctive;
        if (product.image)
            page.image = product.image;
        page.introHtml = plainParagraphs(product.description);
        page.facts = factViews(site.niche.attributes.product, product.attributes);
        page.sources = sourceViews(site, product.attributes);
        page.faqs = product.faqs.map((faq) => ({ question: faq.question, answer: faq.answer }));
        page.offers = resolvedOffers.map(offerView);
        page.showDisclosure = site.niche.monetization.affiliate.enabled && resolvedOffers.length > 0;
        if (brand && emitted('brand', brand.id))
            page.related.push({ label: brand.name, path: brandPath(brand.slug) });
        const faq = faqLd(page.faqs);
        if (!page.tombstone) {
            page.jsonLd.push(productJsonLd({
                product,
                canonical: page.canonical,
                brandName: brand?.name ?? product.brand,
                offers: resolvedOffers,
                origin,
            }));
            if (faq)
                page.jsonLd.push(faq);
        }
        pages.push(page);
        if (result.outcome === 'publish') {
            homeItems.products.push(card(product.name, path, product.distinctive || product.description, brand?.name));
        }
    }
    for (const guide of site.guides) {
        const result = emitted('guide', guide.id);
        if (!result)
            continue;
        const path = guidePath(guide.slug);
        const page = basePage({
            kind: 'guide',
            id: guide.id,
            slug: guide.slug,
            path,
            params: { slug: guide.slug },
            title: guide.title,
            description: guide.description,
            origin,
            result,
            lastmod: guide.reviewed_at ?? site.now,
            crumbs: [
                { name: site.niche.site.name, path: '/' },
                { name: guide.title, path },
            ],
        });
        if (guide.image)
            page.image = guide.image;
        page.bodyHtml = renderMarkdown(guide.body);
        page.bodyText = guide.body;
        page.steps = guide.steps;
        page.faqs = guide.faqs.map((faq) => ({ question: faq.question, answer: faq.answer }));
        page.reviewedBy = guide.reviewed_by;
        page.reviewedAt = guide.reviewed_at;
        const relatedOffers = site.offers.filter((offer) => offer.relates_to.type === 'product' && guide.related_products.includes(offer.relates_to.id));
        page.showDisclosure = site.niche.monetization.affiliate.enabled && relatedOffers.length > 0;
        for (const productId of guide.related_products) {
            const product = site.products.find((item) => item.id === productId);
            if (product && emitted('product', product.id)?.outcome === 'publish') {
                page.related.push({ label: product.name, path: productPath(product.slug) });
            }
        }
        if (!page.tombstone) {
            page.jsonLd.push(guideJsonLd(guide, page.canonical, site.niche.site.name, origin));
            const faq = faqLd(page.faqs);
            if (faq)
                page.jsonLd.push(faq);
        }
        pages.push(page);
        if (result.outcome === 'publish')
            homeItems.guides.push(card(guide.title, path, guide.description));
    }
    for (const event of site.events) {
        const result = emitted('event', event.id);
        if (!result)
            continue;
        const path = eventPath(event.slug);
        const place = event.place ? placeById.get(event.place) : undefined;
        const page = basePage({
            kind: 'event',
            id: event.id,
            slug: event.slug,
            path,
            params: { slug: event.slug },
            title: event.name,
            description: event.summary,
            origin,
            result,
            lastmod: event.start,
            crumbs: [
                { name: site.niche.site.name, path: '/' },
                { name: event.name, path },
            ],
        });
        page.introHtml = plainParagraphs(event.summary);
        page.reviewedAt = event.start;
        if (place && emitted('place', place.id))
            page.related.push({ label: place.name, path: placePath(place.slug) });
        if (!page.tombstone) {
            const eventLd = eventJsonLd({
                name: event.name,
                summary: event.summary,
                start: event.start,
                canonical: page.canonical,
                ...(event.end ? { end: event.end } : {}),
                ...(place ? { placeName: place.name } : {}),
            });
            page.jsonLd.push(eventLd);
        }
        pages.push(page);
        if (result.outcome === 'publish')
            homeItems.events.push(card(event.name, path, event.summary, event.start));
    }
    const faqDecision = emitted('faq', 'site-faq');
    if (faqDecision) {
        const path = pagePath(urls.faq);
        const page = basePage({
            kind: 'faq',
            id: 'site-faq',
            slug: 'faq',
            path,
            params: {},
            title: 'FAQ',
            description: `Questions about ${site.niche.site.name}.`,
            origin,
            result: faqDecision,
            lastmod: site.now,
            crumbs: [
                { name: site.niche.site.name, path: '/' },
                { name: 'FAQ', path },
            ],
        });
        page.faqs = site.faqs.map((faq) => ({ question: faq.question, answer: faq.answer }));
        const faq = faqLd(page.faqs);
        if (faq)
            page.jsonLd.push(faq);
        pages.push(page);
    }
    const featured = site.niche.monetization.featured.enabled
        ? site.listings
            .filter((listing) => listing.featured)
            .map((listing) => listingCards.get(listing.id))
            .filter((item) => Boolean(item))
        : [];
    const homeLastmod = pages
        .filter((page) => page.outcome === 'publish')
        .map((page) => page.lastmod)
        .sort()
        .at(-1) ?? site.now;
    const home = basePage({
        kind: 'home',
        id: 'home',
        slug: '',
        path: '/',
        params: {},
        title: site.niche.home.headline,
        description: site.niche.home.lede,
        origin,
        result: { entity: 'faq', id: 'home', slug: '', tier: 'n/a', outcome: 'publish', reasons: [] },
        lastmod: homeLastmod,
        crumbs: [{ name: site.niche.site.name, path: '/' }],
    });
    home.introHtml = plainParagraphs(site.niche.home.lede);
    home.featured = featured;
    home.groups = [
        section('Guides', homeItems.guides),
        section('Products', homeItems.products),
        section('Categories', homeItems.categories),
        section('Places', homeItems.places),
        section('Brands', homeItems.brands),
        section('Events', homeItems.events),
    ].filter((group) => Boolean(group));
    home.jsonLd.push({
        '@type': 'WebSite',
        '@id': `${origin}/#website`,
        name: site.niche.site.name,
        url: origin,
        description: site.niche.site.description,
        publisher: { '@id': `${origin}/#organization` },
    });
    pages.unshift(home);
    const nav = faqDecision ? [{ label: 'FAQ', path: pagePath(urls.faq) }] : [];
    const adsense = site.niche.monetization.displayAd.enabled &&
        site.niche.monetization.displayAd.provider === 'adsense' &&
        site.niche.monetization.displayAd.clientId
        ? site.niche.monetization.displayAd.clientId
        : undefined;
    return {
        generatedAt: site.now,
        site: site.niche.site,
        theme: site.niche.theme,
        layout: site.niche.layout,
        monetization: {
            disclosure: site.niche.monetization.affiliate.disclosure,
            affiliateEnabled: site.niche.monetization.affiliate.enabled,
            claimHref: site.niche.monetization.claim.href,
            claimLabel: site.niche.monetization.claim.label,
            claimEnabled: site.niche.monetization.claim.enabled && Boolean(site.niche.monetization.claim.href),
            showAd: site.niche.monetization.displayAd.enabled && site.niche.monetization.displayAd.provider !== 'none',
            adProvider: site.niche.monetization.displayAd.provider,
            ...(adsense ? { adsenseClient: adsense } : {}),
        },
        nav,
        pages,
    };
}
function section(label, items) {
    if (items.length === 0)
        return undefined;
    return { label, items };
}
function newestDate(attributes) {
    let latest;
    for (const attribute of Object.values(attributes)) {
        if (!latest || attribute.verified_at > latest)
            latest = attribute.verified_at;
    }
    return latest;
}
function newestListing(site, items) {
    let latest;
    for (const item of items) {
        const listing = site.listings.find((candidate) => item.path.endsWith(`/${candidate.slug}/`));
        const date = listing ? newestDate(listing.attributes) : undefined;
        if (date && (!latest || date > latest))
            latest = date;
    }
    return latest;
}
function factViews(defs, attributes) {
    const facts = [];
    for (const [key, def] of Object.entries(defs)) {
        const attribute = attributes[key];
        if (!attribute || !isPresent(attribute.value))
            continue;
        const value = displayValue(def, attribute.value);
        if (!value)
            continue;
        facts.push({ label: def.label, value });
    }
    return facts;
}
function sourceViews(site, attributes) {
    const ids = new Set();
    for (const attribute of Object.values(attributes)) {
        for (const id of attribute.src)
            ids.add(id);
    }
    return [...ids]
        .sort((a, b) => a.localeCompare(b))
        .flatMap((id) => {
        const source = site.sources.find((item) => item.id === id);
        if (!source)
            return [];
        return [
            {
                id: source.id,
                url: source.url,
                retrievedAt: source.retrieved_at,
                license: source.license,
                ...(source.title ? { title: source.title } : {}),
            },
        ];
    });
}
function resolveOffer(offer, now) {
    if (offer.saleEndsAt && offer.regularPrice && offer.saleEndsAt < now) {
        const { regularPrice, saleEndsAt: _expired, ...rest } = offer;
        return { ...rest, price: regularPrice };
    }
    return offer;
}
function offerView(offer) {
    return {
        label: offer.label,
        url: offer.url,
        ...(offer.merchant ? { merchant: offer.merchant } : {}),
        ...(offer.price ? { price: offer.price } : {}),
        ...(offer.regularPrice ? { regularPrice: offer.regularPrice } : {}),
        ...(offer.saleEndsAt ? { saleEndsAt: offer.saleEndsAt } : {}),
        ...(offer.priceCurrency ? { priceCurrency: offer.priceCurrency } : {}),
    };
}
function facetGroups(site, listings) {
    const groups = [];
    for (const facet of site.niche.facets) {
        if (facet.entity !== 'listing')
            continue;
        const def = site.niche.attributes.listing[facet.attribute];
        if (!def)
            continue;
        const items = [];
        const values = new Set();
        for (const listing of listings) {
            const raw = listing.attributes[facet.attribute]?.value;
            if (!isPresent(raw))
                continue;
            const value = displayValue(def, raw);
            values.add(value);
            items.push(card(listing.name, pagePath(site.niche.urls.listings, listing.slug), listing.distinctive || listing.name, value));
        }
        if (values.size < 2)
            continue;
        groups.push({ label: facet.label, items });
    }
    return groups;
}
function buildListingPage(site, listing, result, ctx) {
    const path = ctx.listingPath(listing.slug);
    const page = basePage({
        kind: 'listing',
        id: listing.id,
        slug: listing.slug,
        path,
        params: { slug: listing.slug },
        title: listing.name,
        description: listing.distinctive || `${listing.name} on ${site.niche.site.name}.`,
        origin: ctx.origin,
        result,
        lastmod: newestDate(listing.attributes) ?? site.now,
        crumbs: [
            { name: site.niche.site.name, path: '/' },
            { name: listing.name, path },
        ],
    });
    page.profile = listing.profile;
    page.status = listing.status;
    page.tier = result.tier;
    if (listing.distinctive)
        page.distinctive = listing.distinctive;
    if (listing.field_note) {
        page.fieldNote = {
            text: listing.field_note.text,
            reviewedBy: listing.field_note.reviewed_by,
            reviewedAt: listing.field_note.reviewed_at,
        };
    }
    if (!page.tombstone) {
        page.facts = factViews(site.niche.attributes.listing, listing.attributes);
        page.sources = sourceViews(site, listing.attributes);
        page.faqs = listing.faqs.map((faq) => ({ question: faq.question, answer: faq.answer }));
        const offers = offersFor(site, 'listing', listing.id).map((offer) => resolveOffer(offer, site.now));
        page.offers = offers.map(offerView);
        page.showDisclosure = site.niche.monetization.affiliate.enabled && offers.length > 0;
        for (const categoryId of listing.categories) {
            const category = ctx.categoryById.get(categoryId);
            if (category && ctx.live('category', category.id)) {
                page.related.push({ label: category.name, path: ctx.categoryPath(category.slug) });
            }
        }
        for (const placeId of listing.places) {
            const place = ctx.placeById.get(placeId);
            if (place && ctx.live('place', place.id)) {
                page.related.push({ label: place.name, path: ctx.placePath(place.slug) });
            }
        }
        if (listing.brand) {
            const brand = site.brands.find((item) => item.id === listing.brand);
            if (brand && ctx.live('brand', brand.id)) {
                page.related.push({ label: brand.name, path: ctx.brandPath(brand.slug) });
            }
        }
        page.jsonLd.push(listingJsonLd({ listing, canonical: page.canonical, labels: ctx.labels }));
        const faq = faqLd(page.faqs);
        if (faq)
            page.jsonLd.push(faq);
    }
    else {
        page.jsonLd.push({
            '@type': 'WebPage',
            name: listing.name,
            description: `${listing.name} is closed.`,
            url: page.canonical,
        });
    }
    return page;
}
function basePage(input) {
    const canonical = absoluteUrl(input.origin, input.path);
    const outcome = input.result.outcome === 'omit' ? 'publish' : input.result.outcome;
    return {
        kind: input.kind,
        id: input.id,
        slug: input.slug,
        path: input.path,
        params: input.params,
        title: input.title,
        description: metaDescription(input.description),
        canonical,
        outcome,
        noindex: outcome === 'noindex' || outcome === 'tombstone',
        tombstone: outcome === 'tombstone',
        lastmod: input.lastmod,
        breadcrumbs: input.crumbs,
        jsonLd: [breadcrumbLd(input.origin, input.crumbs)],
        facts: [],
        sources: [],
        faqs: [],
        offers: [],
        steps: [],
        items: [],
        groups: [],
        related: [],
        showDisclosure: false,
        featured: [],
    };
}
//# sourceMappingURL=manifest.js.map