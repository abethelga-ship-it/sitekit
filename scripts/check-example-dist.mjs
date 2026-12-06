import { readFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const dist = path.resolve('examples/minimal/dist');
const read = (file) => readFileSync(path.join(dist, file), 'utf8');
const has = (file) => existsSync(path.join(dist, file));

const required = [
  'index.html',
  'sitemap.xml',
  'robots.txt',
  'llms.txt',
  'llms-full.txt',
  '_worker.js',
  'listings/fairway-lab/index.html',
  'listings/launch-desk/index.html',
  'listings/closed-clubhouse/index.html',
  'categories/indoor-simulators/index.html',
  'places/dayton-oh/index.html',
  'browse/indoor-simulators/dayton-oh/index.html',
  'products/trackman-io/index.html',
  'guides/budget-a-home-simulator/index.html',
  'guides/aging-net-guide/index.html',
  'brands/fixtureco/index.html',
  'events/fixture-open-house/index.html',
  'faq/index.html',
];

const absent = [
  'listings/empty-bay/index.html',
  'listings/old-catalog/index.html',
  'categories/putting-greens/index.html',
  'places/springfield-oh/index.html',
  'products/thin-mat/index.html',
  'guides/secret-draft/index.html',
  'guides/unreviewed-notes/index.html',
  'events/secret-event/index.html',
];

const failures = [];
for (const file of required) if (!has(file)) failures.push(`missing ${file}`);
for (const file of absent) if (has(file)) failures.push(`unexpected ${file}`);

if (has('index.html')) {
  const home = read('index.html');
  if (!home.includes('Fixture data. Not a real golf business.')) failures.push('home slot missing');
  if (!home.includes('rel="canonical" href="https://fixture.homegolf.example/"')) failures.push('home canonical');
  if (home.includes('type="module"')) failures.push('home shipped client module script');
  if (!home.includes('--sk-accent:#0f6b3c')) failures.push('theme token missing');
}

if (has('listings/fairway-lab/index.html')) {
  const html = read('listings/fairway-lab/index.html');
  if (!html.includes('SportsActivityLocation')) failures.push('venue JSON-LD');
  if (!html.includes('OpeningHoursSpecification')) failures.push('hours JSON-LD');
  if (!html.includes('GeoCoordinates')) failures.push('geo JSON-LD');
  if (!html.includes('FAQPage')) failures.push('listing FAQ JSON-LD');
}

if (has('listings/launch-desk/index.html')) {
  const html = read('listings/launch-desk/index.html');
  if (!html.includes('"@type":"Store"') && !html.includes('"@type": "Store"')) failures.push('dealer Store JSON-LD');
}

if (has('listings/closed-clubhouse/index.html')) {
  const html = read('listings/closed-clubhouse/index.html');
  if (!html.includes('410')) failures.push('tombstone copy');
  if (!html.includes('noindex')) failures.push('tombstone noindex');
}

if (has('guides/budget-a-home-simulator/index.html')) {
  const html = read('guides/budget-a-home-simulator/index.html');
  if (!html.includes('HowTo')) failures.push('howto JSON-LD');
}

if (has('guides/aging-net-guide/index.html')) {
  const html = read('guides/aging-net-guide/index.html');
  if (!html.includes('noindex')) failures.push('stale guide noindex');
}

if (has('products/trackman-io/index.html')) {
  const html = read('products/trackman-io/index.html');
  if (!html.includes('rel="sponsored nofollow')) failures.push('offer rel');
  if (!html.includes('Affiliate disclosure')) failures.push('disclosure');
  if (!html.includes('Product')) failures.push('product JSON-LD');
}

if (has('categories/indoor-simulators/index.html')) {
  const html = read('categories/indoor-simulators/index.html');
  if (!html.includes('ItemList')) failures.push('category ItemList');
}

if (has('sitemap.xml')) {
  const xml = read('sitemap.xml');
  if (!xml.includes('/listings/fairway-lab/')) failures.push('sitemap listing');
  if (xml.includes('closed-clubhouse') || xml.includes('aging-net-guide') || xml.includes('empty-bay') || xml.includes('secret-draft')) {
    failures.push('sitemap includes a non-indexable url');
  }
}

if (has('robots.txt') && !read('robots.txt').includes('https://fixture.homegolf.example/sitemap.xml')) {
  failures.push('robots sitemap');
}

if (has('llms.txt') && (read('llms.txt').includes('secret-draft') || !read('llms.txt').includes('Fairway Lab'))) {
  failures.push('llms.txt contents');
}

if (has('_worker.js')) {
  const worker = read('_worker.js');
  if (!worker.includes('410') || !worker.includes('/listings/closed-clubhouse/')) failures.push('worker 410');
  if (!worker.includes('/guides/aging-net-guide/')) failures.push('worker noindex');
}

if (failures.length > 0) {
  console.error(failures.join('\n'));
  process.exit(1);
}

console.log(`example dist ok (${required.length} expected files)`);
