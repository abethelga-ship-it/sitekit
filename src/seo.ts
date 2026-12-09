import type {
  Attributed,
  BuildArtifacts,
  Crumb,
  Guide,
  HoursSpan,
  Listing,
  Manifest,
  Offer,
  Product,
  PublicPage,
} from './types.js';

export function pagePath(base: string, ...slugs: string[]): string {
  const parts = [base, ...slugs].map((part) => part.replace(/^\/+|\/+$/g, '')).filter(Boolean);
  return `/${parts.join('/')}/`;
}

export function absoluteUrl(origin: string, path: string): string {
  return `${origin.replace(/\/$/, '')}${path.startsWith('/') ? path : `/${path}`}`;
}

export function breadcrumbLd(origin: string, crumbs: Crumb[]): Record<string, unknown> {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: crumbs.map((crumb, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: crumb.name,
      item: absoluteUrl(origin, crumb.path),
    })),
  };
}

export function faqLd(faqs: { question: string; answer: string }[]): Record<string, unknown> | undefined {
  if (faqs.length === 0) return undefined;
  return {
    '@type': 'FAQPage',
    mainEntity: faqs.map((faq) => ({
      '@type': 'Question',
      name: faq.question,
      acceptedAnswer: { '@type': 'Answer', text: faq.answer },
    })),
  };
}

export function itemListLd(name: string, url: string, items: { title: string; path: string }[], origin: string): Record<string, unknown> {
  return {
    '@type': 'ItemList',
    name,
    url,
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.title,
      url: absoluteUrl(origin, item.path),
    })),
  };
}

function stringAttr(attributes: Record<string, Attributed>, key: string): string | undefined {
  const value = attributes[key]?.value;
  return typeof value === 'string' && value.trim() ? value : undefined;
}

function numberAttr(attributes: Record<string, Attributed>, key: string): number | undefined {
  const value = attributes[key]?.value;
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined;
}

function isHours(value: unknown): value is HoursSpan[] {
  return Array.isArray(value);
}

const RESERVED = new Set([
  'streetAddress',
  'addressLocality',
  'addressRegion',
  'postalCode',
  'addressCountry',
  'telephone',
  'email',
  'website',
  'latitude',
  'longitude',
  'openingHours',
  'showroom',
  'serviceArea',
  'priceRange',
  'image',
]);

export function listingJsonLd(input: {
  listing: Listing;
  canonical: string;
  labels: Map<string, string>;
}): Record<string, unknown> {
  const { listing, canonical } = input;
  const website = stringAttr(listing.attributes, 'website');
  const node: Record<string, unknown> = {
    '@type': listing.profile === 'dealer' ? 'Store' : ['SportsActivityLocation', 'LocalBusiness'],
    '@id': `${canonical}#business`,
    name: listing.name,
    description: listing.distinctive || listing.name,
    url: website ?? canonical,
    mainEntityOfPage: canonical,
  };
  const telephone = stringAttr(listing.attributes, 'telephone');
  const email = stringAttr(listing.attributes, 'email');
  const image = stringAttr(listing.attributes, 'image');
  const priceRange = stringAttr(listing.attributes, 'priceRange');
  if (telephone) node.telephone = telephone;
  if (email) node.email = email;
  if (image) node.image = image;
  if (priceRange) node.priceRange = priceRange;

  const street = stringAttr(listing.attributes, 'streetAddress');
  const locality = stringAttr(listing.attributes, 'addressLocality');
  const region = stringAttr(listing.attributes, 'addressRegion');
  const postal = stringAttr(listing.attributes, 'postalCode');
  const country = stringAttr(listing.attributes, 'addressCountry');
  if (street || locality || region || postal || country) {
    node.address = {
      '@type': 'PostalAddress',
      ...(street ? { streetAddress: street } : {}),
      ...(locality ? { addressLocality: locality } : {}),
      ...(region ? { addressRegion: region } : {}),
      ...(postal ? { postalCode: postal } : {}),
      ...(country ? { addressCountry: country } : {}),
    };
  }

  const latitude = numberAttr(listing.attributes, 'latitude');
  const longitude = numberAttr(listing.attributes, 'longitude');
  if (latitude !== undefined && longitude !== undefined) {
    node.geo = { '@type': 'GeoCoordinates', latitude, longitude };
  }

  const hours = listing.attributes.openingHours?.value;
  if (isHours(hours)) {
    node.openingHoursSpecification = hours.map((span) => ({
      '@type': 'OpeningHoursSpecification',
      dayOfWeek: `https://schema.org/${span.day}`,
      opens: span.opens,
      closes: span.closes,
    }));
  }

  const serviceArea = listing.attributes.serviceArea?.value;
  if (typeof serviceArea === 'string' && serviceArea.trim()) node.areaServed = serviceArea;
  if (Array.isArray(serviceArea)) node.areaServed = serviceArea.map(String);

  const extras = Object.entries(listing.attributes)
    .filter(([key, attribute]) => !RESERVED.has(key) && attribute.value !== undefined)
    .map(([key, attribute]) => ({
      '@type': 'PropertyValue',
      name: input.labels.get(key) ?? key,
      value: attribute.value,
    }));
  const showroom = stringAttr(listing.attributes, 'showroom');
  if (showroom) extras.push({ '@type': 'PropertyValue', name: 'Showroom', value: showroom });
  if (extras.length > 0) node.additionalProperty = extras;
  return node;
}

export function productJsonLd(input: {
  product: Product;
  canonical: string;
  brandName: string;
  offers: Offer[];
  origin?: string;
}): Record<string, unknown> {
  const origin = input.origin ?? new URL(input.canonical).origin;
  const resolveUrl = (value: string) => (/^https?:\/\//i.test(value) ? value : absoluteUrl(origin, value));
  const summary = input.product.distinctive?.trim() || input.product.description.replace(/\s+/g, ' ').trim().slice(0, 260);
  const node: Record<string, unknown> = {
    '@type': 'Product',
    '@id': `${input.canonical}#product`,
    name: input.product.name,
    description: summary,
    url: input.canonical,
    brand: { '@type': 'Brand', name: input.brandName },
    ...(input.product.image ? { image: resolveUrl(input.product.image) } : {}),
    ...(input.product.mpn ? { mpn: input.product.mpn } : {}),
    ...(input.product.sku ? { sku: input.product.sku } : {}),
  };
  if (input.offers.length > 0) {
    node.offers = input.offers.map((offer) => {
      const entry: Record<string, unknown> = {
        '@type': 'Offer',
        url: offer.url,
        ...(offer.price ? { price: offer.price } : {}),
        ...(offer.priceCurrency ? { priceCurrency: offer.priceCurrency } : {}),
        ...(offer.availability ? { availability: `https://schema.org/${offer.availability}` } : {}),
      };
      if (offer.merchant) {
        entry.seller = { '@type': 'Organization', name: offer.merchant };
      }
      return entry;
    });
  }
  return node;
}

export function guideJsonLd(guide: Guide, canonical: string, publisher: string, origin: string): Record<string, unknown> {
  const imageUrl = guide.image
    ? /^https?:\/\//i.test(guide.image)
      ? guide.image
      : absoluteUrl(origin, guide.image)
    : undefined;
  if (guide.kind === 'howto') {
    return {
      '@type': 'HowTo',
      '@id': `${canonical}#howto`,
      name: guide.title,
      description: guide.description,
      url: canonical,
      ...(imageUrl ? { image: imageUrl } : {}),
      step: guide.steps.map((step, index) => ({
        '@type': 'HowToStep',
        position: index + 1,
        name: step.name,
        text: step.text,
      })),
      ...(guide.reviewed_at ? { dateModified: guide.reviewed_at } : {}),
    };
  }
  const authorNode = guide.reviewed_by
    ? guide.author_type === 'Organization' || guide.reviewed_by === publisher
      ? { '@type': 'Organization', name: guide.reviewed_by, url: origin }
      : { '@type': 'Person', name: guide.reviewed_by }
    : { '@type': 'Organization', name: publisher, url: origin };
  return {
    '@type': 'Article',
    '@id': `${canonical}#article`,
    headline: guide.title,
    description: guide.description,
    url: canonical,
    mainEntityOfPage: canonical,
    ...(imageUrl ? { image: imageUrl } : {}),
    ...(guide.reviewed_at ? { datePublished: guide.reviewed_at, dateModified: guide.reviewed_at } : {}),
    author: authorNode,
    publisher: { '@type': 'Organization', name: publisher, url: origin },
  };
}

export function eventJsonLd(input: {
  name: string;
  summary: string;
  start: string;
  end?: string;
  canonical: string;
  placeName?: string;
}): Record<string, unknown> {
  return {
    '@type': 'Event',
    name: input.name,
    description: input.summary,
    startDate: input.start,
    ...(input.end ? { endDate: input.end } : {}),
    url: input.canonical,
    eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
    location: input.placeName
      ? { '@type': 'Place', name: input.placeName }
      : { '@type': 'VirtualLocation', url: input.canonical },
  };
}

function xmlEscape(value: string): string {
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
}

export function sitemapXml(origin: string, pages: PublicPage[]): string {
  const urls = pages
    .filter((page) => page.outcome === 'publish')
    .map(
      (page) =>
        `  <url><loc>${xmlEscape(absoluteUrl(origin, page.path))}</loc><lastmod>${page.lastmod}</lastmod></url>`,
    );
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`;
}

export function robotsTxt(origin: string): string {
  return `User-agent: *\nAllow: /\n\nSitemap: ${absoluteUrl(origin, '/sitemap.xml')}\n`;
}

function linkLine(origin: string, page: PublicPage): string {
  const summary = page.description ? `: ${page.description}` : '';
  return `- [${page.title}](${absoluteUrl(origin, page.path)})${summary}`;
}

export function llmsTxt(manifest: Manifest): string {
  const origin = manifest.site.url;
  const sections = new Map<string, PublicPage[]>();
  const headings: Record<PublicPage['kind'], string> = {
    home: 'Start',
    listing: 'Listings',
    category: 'Categories',
    place: 'Places',
    'category-place': 'Category and place',
    brand: 'Brands',
    product: 'Products',
    guide: 'Guides',
    event: 'Events',
    faq: 'FAQ',
  };
  for (const page of manifest.pages) {
    if (page.outcome !== 'publish') continue;
    const heading = headings[page.kind];
    const list = sections.get(heading) ?? [];
    list.push(page);
    sections.set(heading, list);
  }
  const lines = [
    `# ${manifest.site.name}`,
    '',
    `> ${manifest.site.description}`,
    '',
    `Full indexable text: ${absoluteUrl(origin, '/llms-full.txt')}`,
    '',
  ];
  if (manifest.site.fixture) {
    lines.push('This build is fixture data. It is not a real directory.', '');
  }
  for (const [heading, pages] of sections) {
    lines.push(`## ${heading}`, '');
    for (const page of pages) lines.push(linkLine(origin, page));
    lines.push('');
  }
  return `${lines.join('\n').trim()}\n`;
}

export function llmsFullTxt(manifest: Manifest): string {
  const origin = manifest.site.url;
  const chunks: string[] = [
    `# ${manifest.site.name}`,
    '',
    manifest.site.description,
    '',
    'Indexable pages with the text used on the site. noindex, tombstone, draft, and omitted records are left out.',
    '',
  ];
  for (const page of manifest.pages) {
    if (page.outcome !== 'publish') continue;
    chunks.push(`## ${page.title}`, '', absoluteUrl(origin, page.path), '');
    if (page.distinctive) chunks.push(page.distinctive, '');
    if (page.bodyText?.trim()) chunks.push(page.bodyText.trim(), '');
    if (page.steps.length > 0) {
      page.steps.forEach((step, index) => {
        chunks.push(`${index + 1}. ${step.name}: ${step.text}`);
      });
      chunks.push('');
    }
    for (const fact of page.facts) chunks.push(`- ${fact.label}: ${fact.value}`);
    if (page.facts.length > 0) chunks.push('');
    for (const faq of page.faqs) chunks.push(`Q: ${faq.question}`, `A: ${faq.answer}`, '');
  }
  return `${chunks.join('\n').trim()}\n`;
}

export function cloudflareWorkerSource(pages: PublicPage[]): string | undefined {
  const tombstones = new Set<string>();
  const noindex = new Set<string>();
  const add = (set: Set<string>, path: string): void => {
    set.add(path);
    if (path !== '/' && path.endsWith('/')) set.add(path.slice(0, -1));
    if (path !== '/' && !path.endsWith('/')) set.add(`${path}/`);
  };
  for (const page of pages) {
    if (page.outcome === 'tombstone') add(tombstones, page.path);
    if (page.outcome === 'noindex' || page.outcome === 'tombstone') add(noindex, page.path);
  }
  if (tombstones.size === 0 && noindex.size === 0) return undefined;
  return `// Generated by sitekit. Serves static assets, returns 410 for closed listings,
// and sets X-Robots-Tag on noindex pages. Cloudflare Pages _redirects cannot emit 410.
const TOMBSTONES = new Set(${JSON.stringify([...tombstones])});
const NOINDEX = new Set(${JSON.stringify([...noindex])});

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    const asset = await env.ASSETS.fetch(request);
    if (TOMBSTONES.has(pathname)) {
      const headers = new Headers(asset.headers);
      headers.set('X-Robots-Tag', 'noindex');
      headers.set('Cache-Control', 'public, max-age=3600');
      const body = asset.status === 200 ? asset.body : '410 Gone\\n';
      if (asset.status !== 200) headers.set('Content-Type', 'text/plain; charset=utf-8');
      return new Response(body, { status: 410, headers });
    }
    if (NOINDEX.has(pathname)) {
      const headers = new Headers(asset.headers);
      headers.set('X-Robots-Tag', 'noindex');
      return new Response(asset.body, { status: asset.status, headers });
    }
    return asset;
  },
};
`;
}

export function buildArtifacts(manifest: Manifest): BuildArtifacts {
  const workerJs = cloudflareWorkerSource(manifest.pages);
  return {
    sitemapXml: sitemapXml(manifest.site.url, manifest.pages),
    robotsTxt: robotsTxt(manifest.site.url),
    llmsTxt: llmsTxt(manifest),
    llmsFullTxt: llmsFullTxt(manifest),
    ...(workerJs ? { workerJs } : {}),
  };
}
