export declare function parseISODate(value: string): Date | null;
/** Whole days from `earlier` to `later`. Negative when `earlier` is in the future. */
export declare function daysBetween(later: string, earlier: string): number | null;
export declare function isWithinDays(verifiedAt: string, now: string, maxDays: number): boolean;
export declare function todayUTC(date?: Date): string;
export declare function resolveNow(clock: string | undefined, override?: string): string;
