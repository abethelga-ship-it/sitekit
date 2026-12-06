export function parseISODate(value: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const parts = value.split('-').map((part) => Number(part));
  const year = parts[0];
  const month = parts[1];
  const day = parts[2];
  if (!year || !month || !day) return null;
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }
  return date;
}

/** Whole days from `earlier` to `later`. Negative when `earlier` is in the future. */
export function daysBetween(later: string, earlier: string): number | null {
  const end = parseISODate(later);
  const start = parseISODate(earlier);
  if (!end || !start) return null;
  return Math.round((end.getTime() - start.getTime()) / 86_400_000);
}

export function isWithinDays(verifiedAt: string, now: string, maxDays: number): boolean {
  const age = daysBetween(now, verifiedAt);
  if (age === null) return false;
  return age >= 0 && age <= maxDays;
}

export function todayUTC(date = new Date()): string {
  return date.toISOString().slice(0, 10);
}

export function resolveNow(clock: string | undefined, override?: string): string {
  const value = override || process.env.SITEKIT_NOW || clock || todayUTC();
  if (!parseISODate(value)) {
    throw new Error(`Invalid date "${value}". Use YYYY-MM-DD.`);
  }
  return value;
}
