import type { AstroIntegration } from 'astro';
export interface SitekitOptions {
    /** Path to the niche config. Defaults to sitekit.config.ts in the project root. */
    config?: string;
}
export default function sitekit(options?: SitekitOptions): AstroIntegration;
