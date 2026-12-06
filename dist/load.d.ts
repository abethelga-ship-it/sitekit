import type { LoadedSite, ResolvedNiche } from './types.js';
export interface LoadOptions {
    config?: string;
    now?: string;
}
export declare function findConfig(root: string, explicit?: string): Promise<string>;
export declare function importNiche(configPath: string): Promise<ResolvedNiche>;
export declare function loadSite(root: string, options?: LoadOptions): Promise<LoadedSite>;
