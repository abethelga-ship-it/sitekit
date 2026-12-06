import { defineConfig } from 'astro/config';
import sitekit from 'sitekit/astro';

export default defineConfig({
  integrations: [sitekit()],
});
