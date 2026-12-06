import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { evaluateSite, hasErrors } from './gates.js';
import { loadSite } from './load.js';
const HELP = `sitekit — static niche directories

Usage:
  sitekit validate [--root dir] [--config file] [--now YYYY-MM-DD] [--json]
  sitekit gate     [--root dir] [--config file] [--now YYYY-MM-DD] [--json]
  sitekit build    [--root dir] [--config file] [--now YYYY-MM-DD]
  sitekit report   [--root dir] [--config file] [--now YYYY-MM-DD] [--json]
  sitekit ingest | merge | verify

validate  checks schema, provenance, and references
gate      prints what will publish, noindex, tombstone, or not generate
build     validates, then runs astro build (sitemap, llms.txt, JSON-LD)
report    tier counts, stale facts, and orphan warnings
`;
function flags(argv) {
    const { values, positionals } = parseArgs({
        args: argv,
        options: {
            root: { type: 'string' },
            config: { type: 'string' },
            now: { type: 'string' },
            json: { type: 'boolean', default: false },
            help: { type: 'boolean', short: 'h', default: false },
        },
        allowPositionals: true,
    });
    return {
        command: positionals[0] ?? 'help',
        help: values.help === true || positionals[0] === 'help' || positionals.length === 0,
        flags: {
            root: path.resolve(values.root ?? process.cwd()),
            ...(values.config ? { config: values.config } : {}),
            ...(values.now ? { now: values.now } : {}),
            json: values.json === true,
        },
    };
}
function printIssues(issues) {
    if (issues.length === 0) {
        console.log('validate: no issues');
        return;
    }
    for (const issue of issues) {
        const where = issue.path ? ` ${issue.path}` : '';
        console.log(`${issue.level.toUpperCase()} ${issue.code}${where}`);
        console.log(`  ${issue.message}`);
    }
}
function printDecision(decision) {
    const why = decision.reasons.map((item) => item.message).join('; ');
    const tier = decision.tier.padEnd(3, ' ');
    const outcome = decision.outcome.padEnd(9, ' ');
    const entity = decision.entity.padEnd(16, ' ');
    console.log(`${outcome} ${tier} ${entity} ${decision.slug}${why ? `  ${why}` : ''}`);
}
function summarize(decisions) {
    const count = (outcome) => decisions.filter((decision) => decision.outcome === outcome).length;
    return `pages: ${count('publish')} publish, ${count('noindex')} noindex, ${count('tombstone')} tombstone, ${count('omit')} omit`;
}
async function load(options) {
    return loadSite(options.root, {
        ...(options.config ? { config: options.config } : {}),
        ...(options.now ? { now: options.now } : {}),
    });
}
function resolveAstro(root) {
    const require = createRequire(path.join(root, 'package.json'));
    let pkgJson;
    try {
        pkgJson = require.resolve('astro/package.json');
    }
    catch {
        throw new Error('astro is not installed in this site. Add astro next to sitekit.');
    }
    const dir = path.dirname(pkgJson);
    const pkg = require(pkgJson);
    const bin = typeof pkg.bin === 'string' ? pkg.bin : pkg.bin?.astro;
    if (bin) {
        const full = path.join(dir, bin);
        if (existsSync(full))
            return full;
    }
    for (const candidate of ['astro.js', 'bin/astro.mjs']) {
        const full = path.join(dir, candidate);
        if (existsSync(full))
            return full;
    }
    throw new Error('Could not find the Astro CLI in the installed astro package.');
}
function stub(name, todo) {
    console.log(`sitekit ${name} is a stub in v0.1.0.`);
    console.log(`TODO: ${todo}`);
    return 0;
}
export async function run(argv) {
    const parsed = flags(argv);
    if (parsed.command === 'help' || (parsed.help && parsed.command === 'help')) {
        console.log(HELP);
        return 0;
    }
    if (parsed.command === 'ingest') {
        return stub('ingest', 'Pull licensed source snapshots into data/inbox/ for human review. Not in v0.1.');
    }
    if (parsed.command === 'merge') {
        return stub('merge', 'Merge reviewed inbox records into data/ without dropping provenance. Not in v0.1.');
    }
    if (parsed.command === 'verify') {
        return stub('verify', 'Re-check stored facts against their sources and refresh verified_at. Not in v0.1.');
    }
    if (!['validate', 'gate', 'build', 'report'].includes(parsed.command)) {
        console.error(`Unknown command "${parsed.command}".\n`);
        console.error(HELP);
        return 2;
    }
    const site = await load(parsed.flags);
    const errored = hasErrors(site);
    if (parsed.command === 'validate') {
        if (parsed.flags.json) {
            console.log(JSON.stringify({ now: site.now, issues: site.issues }, null, 2));
        }
        else {
            printIssues(site.issues);
        }
        return errored ? 1 : 0;
    }
    if (errored && parsed.command === 'build') {
        printIssues(site.issues.filter((issue) => issue.level === 'error'));
        console.error('sitekit build: validation failed.');
        return 1;
    }
    const evaluation = evaluateSite(site);
    if (parsed.command === 'gate') {
        if (parsed.flags.json) {
            console.log(JSON.stringify({ issues: site.issues, ...evaluation }, null, 2));
        }
        else {
            if (site.issues.length > 0)
                printIssues(site.issues);
            for (const decision of evaluation.decisions)
                printDecision(decision);
            console.log(summarize(evaluation.decisions));
        }
        return errored ? 1 : 0;
    }
    if (parsed.command === 'report') {
        const tiers = { T0: 0, T1: 0, T2: 0 };
        for (const decision of evaluation.decisions) {
            if (decision.entity !== 'listing')
                continue;
            if (decision.tier === 'T0' || decision.tier === 'T1' || decision.tier === 'T2')
                tiers[decision.tier] += 1;
        }
        if (parsed.flags.json) {
            console.log(JSON.stringify({
                now: site.now,
                listings: tiers,
                outcomes: {
                    publish: evaluation.decisions.filter((item) => item.outcome === 'publish').length,
                    noindex: evaluation.decisions.filter((item) => item.outcome === 'noindex').length,
                    tombstone: evaluation.decisions.filter((item) => item.outcome === 'tombstone').length,
                    omit: evaluation.decisions.filter((item) => item.outcome === 'omit').length,
                },
                staleFacts: evaluation.staleFacts,
                orphans: evaluation.orphans,
                issues: site.issues,
            }, null, 2));
        }
        else {
            console.log(`now: ${site.now}`);
            console.log(`listings: T0 ${tiers.T0}, T1 ${tiers.T1}, T2 ${tiers.T2}`);
            console.log(summarize(evaluation.decisions));
            console.log(`stale facts: ${evaluation.staleFacts.length}`);
            for (const fact of evaluation.staleFacts) {
                console.log(`  ${fact.entity} ${fact.id} ${fact.attribute} verified ${fact.verified_at} (${fact.ageDays} days)`);
            }
            console.log(`orphan warnings: ${evaluation.orphans.length}`);
            for (const orphan of evaluation.orphans)
                console.log(`  ${orphan.code}: ${orphan.message}`);
        }
        return errored ? 1 : 0;
    }
    if (parsed.flags.now)
        process.env.SITEKIT_NOW = parsed.flags.now;
    const astroBin = resolveAstro(parsed.flags.root);
    const child = spawnSync(process.execPath, [astroBin, 'build'], {
        cwd: parsed.flags.root,
        stdio: 'inherit',
        env: { ...process.env, ASTRO_TELEMETRY_DISABLED: '1' },
    });
    return child.status ?? 1;
}
//# sourceMappingURL=cli.js.map