import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { evaluateSite, hasErrors } from './gates.js';
import { loadSite } from './load.js';
import { buildManifest } from './manifest.js';
import { buildArtifacts } from './seo.js';
function rootPath(root) {
    if (root instanceof URL)
        return fileURLToPath(root);
    if (root.startsWith('file:'))
        return fileURLToPath(root);
    return root;
}
const SLOT_NAMES = ['Header', 'Footer', 'HomeHero', 'HomeBelow', 'ListingAside', 'GuideAside', 'ProductAside'];
export default function sitekit(options = {}) {
    let manifestPath = '';
    return {
        name: 'sitekit',
        hooks: {
            'astro:config:setup': async ({ config, updateConfig, injectRoute, addWatchFile, logger, command }) => {
                const root = rootPath(config.root);
                const site = await loadSite(root, options.config ? { config: options.config } : {});
                const errors = site.issues.filter((issue) => issue.level === 'error');
                for (const issue of site.issues) {
                    const line = `${issue.code}: ${issue.message}`;
                    if (issue.level === 'error')
                        logger.error(line);
                    else
                        logger.warn(line);
                }
                if (hasErrors(site)) {
                    throw new Error(`sitekit: ${errors.length} validation error${errors.length === 1 ? '' : 's'}`);
                }
                const manifest = buildManifest(site, evaluateSite(site));
                const cacheDir = path.join(root, '.sitekit');
                mkdirSync(cacheDir, { recursive: true });
                manifestPath = path.join(cacheDir, 'manifest.json');
                writeFileSync(manifestPath, JSON.stringify(manifest));
                const packageRoot = fileURLToPath(new URL('..', import.meta.url));
                const themeFile = path.join(root, 'src', 'theme.css');
                const theme = exists(themeFile) ? themeFile : path.join(packageRoot, 'styles', 'empty.css');
                const alias = [
                    { find: '@sitekit/manifest', replacement: manifestPath },
                    { find: '@sitekit/theme.css', replacement: theme },
                    ...SLOT_NAMES.map((name) => {
                        const custom = path.join(root, 'src', 'slots', `${name}.astro`);
                        const fallback = path.join(packageRoot, 'slots', `${name}.astro`);
                        return { find: `@sitekit/slot/${name}`, replacement: exists(custom) ? custom : fallback };
                    }),
                ];
                updateConfig({
                    site: site.niche.site.url,
                    output: 'static',
                    trailingSlash: 'always',
                    prefetch: false,
                    build: { format: 'directory' },
                    vite: { resolve: { alias } },
                });
                for (const file of site.files)
                    addWatchFile(file);
                addWatchFile(themeFile);
                const pages = new URL('../pages/', import.meta.url);
                const kinds = new Map();
                for (const page of manifest.pages)
                    kinds.set(page.kind, (kinds.get(page.kind) ?? 0) + 1);
                const route = (kind, pattern, file, dynamic) => {
                    if ((kinds.get(kind) ?? 0) === 0)
                        return;
                    injectRoute({
                        pattern,
                        entrypoint: new URL(file, pages),
                        prerender: true,
                    });
                    void dynamic;
                };
                route('home', '/', 'home.astro', false);
                route('listing', `${site.niche.urls.listings}/[slug]`, 'listing.astro', true);
                route('category', `${site.niche.urls.categories}/[slug]`, 'category.astro', true);
                route('place', `${site.niche.urls.places}/[slug]`, 'place.astro', true);
                route('category-place', `${site.niche.urls.browse}/[category]/[place]`, 'browse.astro', true);
                route('brand', `${site.niche.urls.brands}/[slug]`, 'brand.astro', true);
                route('product', `${site.niche.urls.products}/[slug]`, 'product.astro', true);
                route('guide', `${site.niche.urls.guides}/[slug]`, 'guide.astro', true);
                route('event', `${site.niche.urls.events}/[slug]`, 'event.astro', true);
                route('faq', site.niche.urls.faq, 'faq.astro', false);
                logger.info(`sitekit ${command}: ${manifest.pages.length} pages (${site.now})`);
            },
            'astro:build:done': async ({ dir, logger }) => {
                if (!manifestPath)
                    return;
                const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
                const artifacts = buildArtifacts(manifest);
                const out = fileURLToPath(dir);
                writeFileSync(path.join(out, 'sitemap.xml'), artifacts.sitemapXml);
                writeFileSync(path.join(out, 'robots.txt'), artifacts.robotsTxt);
                writeFileSync(path.join(out, 'llms.txt'), artifacts.llmsTxt);
                writeFileSync(path.join(out, 'llms-full.txt'), artifacts.llmsFullTxt);
                if (artifacts.workerJs) {
                    writeFileSync(path.join(out, '_worker.js'), artifacts.workerJs);
                    logger.info('sitekit: wrote _worker.js for 410 tombstones and noindex headers');
                }
                logger.info('sitekit: wrote sitemap.xml, robots.txt, llms.txt, llms-full.txt');
            },
        },
    };
}
function exists(file) {
    return existsSync(file);
}
//# sourceMappingURL=integration.js.map