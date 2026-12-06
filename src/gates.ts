import { daysBetween, isWithinDays } from './dates.js';
import { isPresent } from './text.js';
import type {
  Attributed,
  Evaluation,
  EventRecord,
  GateDecision,
  Guide,
  Listing,
  LoadedSite,
  Outcome,
  Product,
  Reason,
  Source,
  StaleFact,
  Tier,
} from './types.js';

interface SourceGate {
  ok: boolean;
  independent: number;
  ownerConfirmed: boolean;
}

function hostOf(url: string): string {
  try {
    return new URL(url).host.toLowerCase();
  } catch {
    return url.toLowerCase();
  }
}

function sourceGate(
  attributes: Attributed[],
  sources: Map<string, Source>,
  minimum: number,
  ownerSatisfies: boolean,
): SourceGate {
  const hosts = new Set<string>();
  let ownerConfirmed = false;
  for (const attribute of attributes) {
    if (attribute.method === 'owner-confirmed') ownerConfirmed = true;
    for (const id of attribute.src) {
      const source = sources.get(id);
      if (!source) continue;
      hosts.add(hostOf(source.url));
    }
  }
  const independent = hosts.size;
  const ok = (ownerSatisfies && ownerConfirmed) || independent >= minimum;
  return { ok, independent, ownerConfirmed };
}

function reason(code: string, message: string): Reason {
  return { code, message };
}

function decision(
  entity: GateDecision['entity'],
  id: string,
  slug: string,
  tier: Tier,
  outcome: Outcome,
  reasons: Reason[],
): GateDecision {
  return { entity, id, slug, tier, outcome, reasons };
}

function presentAttributes(attributes: Record<string, Attributed>, freshOnly: boolean, now: string, maxAge: number): Attributed[] {
  return Object.values(attributes).filter((attribute) => {
    if (!isPresent(attribute.value)) return false;
    if (!freshOnly) return true;
    return isWithinDays(attribute.verified_at, now, maxAge);
  });
}

function newest(attributes: Record<string, Attributed>): string | undefined {
  let latest: string | undefined;
  for (const attribute of Object.values(attributes)) {
    if (!latest || attribute.verified_at > latest) latest = attribute.verified_at;
  }
  return latest;
}

function factFaqs(listing: Listing, minAnswer: number): number {
  let count = 0;
  for (const faq of listing.faqs) {
    if (faq.question.trim().length < 8) continue;
    if (faq.answer.trim().length < minAnswer) continue;
    if (faq.fact_ids.length === 0) continue;
    const cited = faq.fact_ids.every((id) => {
      const attribute = listing.attributes[id];
      return Boolean(attribute && isPresent(attribute.value));
    });
    if (cited) count += 1;
  }
  return count;
}

function fieldNoteOk(listing: Listing, minChars: number): boolean {
  const note = listing.field_note;
  if (!note) return false;
  return note.text.trim().length >= minChars && note.reviewed_by.trim().length > 0 && Boolean(note.reviewed_at);
}

export function evaluateSite(site: LoadedSite): Evaluation {
  const sources = new Map(site.sources.map((source) => [source.id, source]));
  const decisions: GateDecision[] = [];
  const staleFacts: StaleFact[] = [];

  for (const listing of site.listings) {
    decisions.push(evaluateListing(site, listing, sources));
    for (const [key, attribute] of Object.entries(listing.attributes)) {
      const age = daysBetween(site.now, attribute.verified_at);
      if (age !== null && age > site.niche.gates.t1.maxVerifiedAgeDays) {
        staleFacts.push({
          entity: 'listing',
          id: listing.id,
          attribute: key,
          verified_at: attribute.verified_at,
          ageDays: age,
        });
      }
    }
  }
  for (const product of site.products) {
    decisions.push(evaluateProduct(site, product, sources));
    for (const [key, attribute] of Object.entries(product.attributes)) {
      const age = daysBetween(site.now, attribute.verified_at);
      if (age !== null && age > site.niche.gates.t1.maxVerifiedAgeDays) {
        staleFacts.push({
          entity: 'product',
          id: product.id,
          attribute: key,
          verified_at: attribute.verified_at,
          ageDays: age,
        });
      }
    }
  }
  for (const guide of site.guides) decisions.push(evaluateGuide(site, guide));
  for (const event of site.events) decisions.push(evaluateEvent(site, event));

  const listingDecision = new Map(decisions.filter((item) => item.entity === 'listing').map((item) => [item.id, item]));
  const productDecision = new Map(decisions.filter((item) => item.entity === 'product').map((item) => [item.id, item]));

  const countsFor = (listing: Listing): boolean => {
    const result = listingDecision.get(listing.id);
    return result?.outcome === 'publish' && (result.tier === 'T1' || result.tier === 'T2');
  };

  for (const category of site.categories) {
    const count = site.listings.filter(
      (listing) => countsFor(listing) && listing.categories.includes(category.id),
    ).length;
    decisions.push(hubDecision('category', category.id, category.slug, count, site.niche.gates.categoryHub.minT1Listings, 'category'));
  }
  for (const place of site.places) {
    const count = site.listings.filter((listing) => countsFor(listing) && listing.places.includes(place.id)).length;
    decisions.push(hubDecision('place', place.id, place.slug, count, site.niche.gates.geoHub.minT1Listings, 'place'));
  }

  const pairs = new Map<string, { category: string; place: string; count: number }>();
  for (const listing of site.listings) {
    for (const category of listing.categories) {
      for (const place of listing.places) {
        const key = `${category}\u0000${place}`;
        const row = pairs.get(key) ?? { category, place, count: 0 };
        if (countsFor(listing)) row.count += 1;
        pairs.set(key, row);
      }
    }
  }
  for (const intro of site.intros) {
    const key = `${intro.category}\u0000${intro.place}`;
    if (!pairs.has(key)) pairs.set(key, { category: intro.category, place: intro.place, count: 0 });
  }
  for (const pair of pairs.values()) {
    const category = site.categories.find((item) => item.id === pair.category);
    const place = site.places.find((item) => item.id === pair.place);
    if (!category || !place) continue;
    const intro = site.intros.find((item) => item.category === pair.category && item.place === pair.place);
    decisions.push(evaluatePair(site, category.slug, place.slug, pair.category, pair.place, pair.count, intro));
  }

  for (const brand of site.brands) {
    const products = site.products.filter((product) => {
      const result = productDecision.get(product.id);
      return product.brand === brand.id && result?.outcome === 'publish';
    }).length;
    const listings = site.listings.filter((listing) => listing.brand === brand.id && countsFor(listing)).length;
    const total = products + listings;
    const minimum = site.niche.gates.brand.minProducts;
    const reasons: Reason[] = [];
    let outcome: Outcome = 'publish';
    if (total < minimum) {
      outcome = 'omit';
      reasons.push(reason('hub_count', `${total} indexable products or listings; need ${minimum}`));
    }
    if (outcome === 'omit' && total === 0 && listings === 0 && products === 0) {
      const any = site.products.some((product) => product.brand === brand.id) || site.listings.some((listing) => listing.brand === brand.id);
      if (!any) continue;
    }
    decisions.push(decision('brand', brand.id, brand.slug, 'n/a', outcome, reasons));
  }

  if (site.faqs.length > 0) {
    const ready = site.faqs.filter((faq) => faq.answer.trim().length >= site.niche.gates.faq.minAnswerChars).length;
    const minimum = site.niche.gates.faq.minItems;
    const reasons: Reason[] = [];
    const outcome: Outcome = ready >= minimum ? 'publish' : 'omit';
    if (outcome === 'omit') reasons.push(reason('faq', `${ready} answers long enough; need ${minimum}`));
    decisions.push(decision('faq', 'site-faq', 'faq', 'n/a', outcome, reasons));
  }

  const order = ['listing', 'product', 'guide', 'event', 'category', 'place', 'category-place', 'brand', 'faq'];
  decisions.sort((a, b) => order.indexOf(a.entity) - order.indexOf(b.entity) || a.slug.localeCompare(b.slug));
  staleFacts.sort((a, b) => b.ageDays - a.ageDays || a.id.localeCompare(b.id) || a.attribute.localeCompare(b.attribute));

  return { now: site.now, decisions, staleFacts, orphans: orphansOf(site) };
}

function hubDecision(
  entity: 'category' | 'place',
  id: string,
  slug: string,
  count: number,
  minimum: number,
  noun: string,
): GateDecision {
  if (count >= minimum) return decision(entity, id, slug, 'n/a', 'publish', []);
  return decision(entity, id, slug, 'n/a', 'omit', [
    reason('hub_count', `${count} indexable T1 listings; a ${noun} hub needs ${minimum}`),
  ]);
}

function evaluatePair(
  site: LoadedSite,
  categorySlug: string,
  placeSlug: string,
  categoryId: string,
  placeId: string,
  count: number,
  intro: LoadedSite['intros'][number] | undefined,
): GateDecision {
  const gate = site.niche.gates.categoryGeo;
  const reasons: Reason[] = [];
  const slug = `${categorySlug}--${placeSlug}`;
  const id = `${categoryId}__${placeId}`;
  if (count < gate.minT1Listings) {
    reasons.push(reason('hub_count', `${count} indexable T1 listings; a category × place page needs ${gate.minT1Listings}`));
  }
  let introOk = false;
  if (!intro) {
    if (gate.requireReviewedIntro) reasons.push(reason('intro', 'missing reviewed intro'));
  } else if (intro.intro.trim().length < gate.introMinChars || intro.reviewed_by.trim().length === 0) {
    reasons.push(reason('intro', `reviewed intro must be at least ${gate.introMinChars} characters and name a reviewer`));
  } else {
    introOk = true;
  }
  if (reasons.length > 0) return decision('category-place', id, slug, 'n/a', 'omit', reasons);
  const age = intro?.reviewed_at ? daysBetween(site.now, intro.reviewed_at) : null;
  if (introOk && age !== null && age > site.niche.gates.staleNoindexDays) {
    return decision('category-place', id, slug, 'n/a', 'noindex', [
      reason('stale', `intro reviewed ${intro?.reviewed_at} is ${age} days old; noindex after ${site.niche.gates.staleNoindexDays}`),
    ]);
  }
  return decision('category-place', id, slug, 'n/a', 'publish', []);
}

function evaluateListing(site: LoadedSite, listing: Listing, sources: Map<string, Source>): GateDecision {
  const gate = site.niche.gates;
  const fresh = presentAttributes(listing.attributes, true, site.now, gate.t1.maxVerifiedAgeDays);
  const structural = presentAttributes(listing.attributes, false, site.now, gate.t1.maxVerifiedAgeDays);
  const freshSources = sourceGate(fresh, sources, gate.t1.minIndependentSources, gate.t1.ownerConfirmedSatisfies);
  const structuralSources = sourceGate(structural, sources, gate.t1.minIndependentSources, gate.t1.ownerConfirmedSatisfies);
  const distinctive = (listing.distinctive ?? '').trim();
  const distinctiveOk = !gate.t1.requireDistinctive || distinctive.length >= gate.t1.distinctiveMinChars;
  const structuralT1 = structural.length >= gate.t1.minAttributes && structuralSources.ok && distinctiveOk;
  const freshT1 = fresh.length >= gate.t1.minAttributes && freshSources.ok && distinctiveOk;
  const faqs = factFaqs(listing, gate.t2.factAnswerMinChars);
  const noteOk = !gate.t2.requireFieldNote || fieldNoteOk(listing, gate.t2.fieldNoteMinChars);
  const freshT2 = freshT1 && fresh.length >= gate.t2.minAttributes && noteOk && faqs >= gate.t2.minFactFaqs;
  const tier: Tier = freshT2 ? 'T2' : freshT1 ? 'T1' : 'T0';
  const reasons: Reason[] = [];

  if (listing.status === 'closed' && structuralT1) {
    reasons.push(reason('closed', 'closed listing; emitting a 410 tombstone'));
    return decision('listing', listing.id, listing.slug, tier === 'T0' ? 'T1' : tier, 'tombstone', reasons);
  }

  if (!freshT1) {
    if (fresh.length < gate.t1.minAttributes) {
      reasons.push(
        reason(
          'attributes',
          `${fresh.length} attribute${fresh.length === 1 ? '' : 's'} verified within ${gate.t1.maxVerifiedAgeDays} days; need ${gate.t1.minAttributes}`,
        ),
      );
    }
    if (!freshSources.ok) {
      const owner = gate.t1.ownerConfirmedSatisfies ? ' or one owner-confirmed attribute' : '';
      reasons.push(
        reason(
          'sources',
          `${freshSources.independent} independent source host${freshSources.independent === 1 ? '' : 's'}; need ${gate.t1.minIndependentSources}${owner}`,
        ),
      );
    }
    if (!distinctiveOk) {
      reasons.push(
        reason(
          'distinctive',
          distinctive.length === 0
            ? 'human-written distinctive line is missing'
            : `distinctive line is ${distinctive.length} characters; need ${gate.t1.distinctiveMinChars}`,
        ),
      );
    }
    const verified = newest(listing.attributes);
    if (verified && !isWithinDays(verified, site.now, gate.t1.maxVerifiedAgeDays)) {
      const age = daysBetween(site.now, verified);
      reasons.push(
        reason('freshness', `newest verification ${verified} is ${age ?? '?'} days old; T1 requires ${gate.t1.maxVerifiedAgeDays}`),
      );
    }
    if (listing.status === 'closed') {
      reasons.push(reason('closed', 'closed, but the listing never met the T1 bar, so no tombstone is generated'));
    }
    return decision('listing', listing.id, listing.slug, 'T0', 'omit', reasons);
  }

  const verified = newest(listing.attributes);
  const age = verified ? daysBetween(site.now, verified) : null;
  if (age !== null && age > gate.staleNoindexDays) {
    return decision('listing', listing.id, listing.slug, tier, 'noindex', [
      reason('stale', `newest verification ${verified} is ${age} days old; noindex after ${gate.staleNoindexDays}`),
    ]);
  }
  return decision('listing', listing.id, listing.slug, tier, 'publish', []);
}

function evaluateProduct(site: LoadedSite, product: Product, sources: Map<string, Source>): GateDecision {
  const gate = site.niche.gates.product;
  if (product.draft) return decision('product', product.id, product.slug, 'T0', 'omit', [reason('draft', 'draft product')]);
  const fresh = presentAttributes(product.attributes, true, site.now, site.niche.gates.t1.maxVerifiedAgeDays);
  const sourcesOk = sourceGate(fresh, sources, gate.minIndependentSources, true);
  const descriptionOk = product.description.trim().length >= gate.minDescriptionChars;
  const reasons: Reason[] = [];
  if (fresh.length < gate.minAttributes) {
    reasons.push(
        reason(
          'attributes',
          `${fresh.length} attribute${fresh.length === 1 ? '' : 's'} verified within ${site.niche.gates.t1.maxVerifiedAgeDays} days; need ${gate.minAttributes}`,
        ),
    );
  }
  if (!sourcesOk.ok) {
    reasons.push(reason('sources', `${sourcesOk.independent} independent source hosts; need ${gate.minIndependentSources}`));
  }
  if (!descriptionOk) {
    reasons.push(
      reason('description', `description is ${product.description.trim().length} characters; need ${gate.minDescriptionChars}`),
    );
  }
  if (reasons.length > 0) return decision('product', product.id, product.slug, 'T0', 'omit', reasons);
  const verified = newest(product.attributes);
  const age = verified ? daysBetween(site.now, verified) : null;
  if (age !== null && age > site.niche.gates.staleNoindexDays) {
    return decision('product', product.id, product.slug, 'T1', 'noindex', [
      reason('stale', `newest verification ${verified} is ${age} days old; noindex after ${site.niche.gates.staleNoindexDays}`),
    ]);
  }
  return decision('product', product.id, product.slug, 'T1', 'publish', []);
}

function evaluateGuide(site: LoadedSite, guide: Guide): GateDecision {
  const gate = site.niche.gates.guide;
  if (guide.draft) return decision('guide', guide.id, guide.slug, 'n/a', 'omit', [reason('draft', 'draft guide')]);
  const reasons: Reason[] = [];
  if (gate.requireReview && (!guide.reviewed_by?.trim() || !guide.reviewed_at)) {
    reasons.push(reason('review', 'reviewed_by and reviewed_at are required'));
  }
  const length = guide.body.trim().length;
  if (length < gate.minBodyChars) {
    reasons.push(reason('body', `body is ${length} characters; need ${gate.minBodyChars}`));
  }
  if (guide.kind === 'howto' && guide.steps.length < gate.minSteps) {
    reasons.push(reason('steps', `${guide.steps.length} steps; a how-to needs ${gate.minSteps}`));
  }
  if (reasons.length > 0) return decision('guide', guide.id, guide.slug, 'n/a', 'omit', reasons);
  const age = guide.reviewed_at ? daysBetween(site.now, guide.reviewed_at) : null;
  if (age !== null && age > site.niche.gates.staleNoindexDays) {
    return decision('guide', guide.id, guide.slug, 'n/a', 'noindex', [
      reason('stale', `reviewed ${guide.reviewed_at} is ${age} days old; noindex after ${site.niche.gates.staleNoindexDays}`),
    ]);
  }
  return decision('guide', guide.id, guide.slug, 'n/a', 'publish', []);
}

function evaluateEvent(site: LoadedSite, event: EventRecord): GateDecision {
  if (event.draft) return decision('event', event.id, event.slug, 'n/a', 'omit', [reason('draft', 'draft event')]);
  const length = event.summary.trim().length;
  if (length < site.niche.gates.event.minSummaryChars) {
    return decision('event', event.id, event.slug, 'n/a', 'omit', [
      reason('summary', `summary is ${length} characters; need ${site.niche.gates.event.minSummaryChars}`),
    ]);
  }
  const age = daysBetween(site.now, event.start);
  if (age !== null && age > site.niche.gates.staleNoindexDays) {
    return decision('event', event.id, event.slug, 'n/a', 'noindex', [
      reason('stale', `event start ${event.start} is ${age} days ago; noindex after ${site.niche.gates.staleNoindexDays}`),
    ]);
  }
  return decision('event', event.id, event.slug, 'n/a', 'publish', []);
}

function orphansOf(site: LoadedSite): Evaluation['orphans'] {
  return site.issues
    .filter((issue) => issue.level === 'warning')
    .map((issue) => ({
      code: issue.code,
      message: issue.message,
      ...(issue.path ? { path: issue.path } : {}),
    }));
}

export function hasErrors(site: LoadedSite): boolean {
  return site.issues.some((issue) => issue.level === 'error');
}
