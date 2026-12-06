import type { AttrDef, FormField, Gates, Monetization, NicheInput, ResolvedNiche, ThemeTokens, UrlPaths } from './types.js';
export declare const PROVENANCE_FIELDS: readonly FormField[];
export declare const DEFAULT_GATES: Gates;
export declare const DEFAULT_URLS: UrlPaths;
export declare const DEFAULT_MONETIZATION: Monetization;
export declare const DEFAULT_THEME: ThemeTokens;
export declare const attr: {
    string(options: {
        label: string;
        minLength?: number;
        maxLength?: number;
    }): AttrDef;
    number(options: {
        label: string;
        min?: number;
        max?: number;
        unit?: string;
    }): AttrDef;
    boolean(options: {
        label: string;
    }): AttrDef;
    enum(values: readonly string[], options: {
        label: string;
    }): AttrDef;
    stringList(options: {
        label: string;
    }): AttrDef;
    hours(options: {
        label: string;
    }): AttrDef;
};
export declare function defineNiche(input: NicheInput): ResolvedNiche;
export declare function isResolvedNiche(value: unknown): value is ResolvedNiche;
export declare function formFields(niche: ResolvedNiche, entity: 'listing' | 'product'): FormField[];
