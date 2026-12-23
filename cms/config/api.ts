import type { Core } from '@strapi/strapi';

const config: Core.Config.Api = {
  rest: {
    defaultLimit: 25,
    // The site asks for up to 200 articles per locale in one request (lists,
    // sitemap, llms.txt). At 100, English (110 articles on 2026-12-22) silently
    // lost its 10 oldest from the sitemap and the /articles list.
    maxLimit: 250,
    withCount: true,
    strictParams: true,
  },
  documents: {
    strictParams: true,
  },
};

export default config;
