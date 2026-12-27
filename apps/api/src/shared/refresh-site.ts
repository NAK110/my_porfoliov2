import type { CacheTag } from '@portfolio/contracts';
import { logger } from './logger';

export type SiteConfig = {
  siteUrl: string;
  revalidateSecret: string;
};

export function createSiteRefresh({ siteUrl, revalidateSecret }: SiteConfig) {
  // * Never throws: the content is already saved, and the site's cache also expires on a timer.
  return async (tag: CacheTag) => {
    try {
      const response = await fetch(new URL('/api/revalidate', siteUrl), {
        method: 'POST',
        headers: {
          authorization: `Bearer ${revalidateSecret}`,
          'content-type': 'application/json',
        },
        body: JSON.stringify({ tag }),
        signal: AbortSignal.timeout(5000),
      });
      if (!response.ok) {
        logger.error(`Site refresh failed with ${response.status}`);
      }
      return response.ok;
    } catch (error) {
      logger.error({ err: error }, 'Site refresh failed');
      return false;
    }
  };
}

export type RefreshSite = ReturnType<typeof createSiteRefresh>;
