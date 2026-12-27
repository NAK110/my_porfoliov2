import { sectionsSchema } from '@portfolio/contracts';
import { cacheLife, cacheTag } from 'next/cache';

export async function getSections() {
  'use cache';
  cacheTag('sections');
  // * The long expiry keeps serving the last good copy while the API or database is down.
  cacheLife({ stale: 300, revalidate: 3600, expire: 31_536_000 });

  const response = await fetch(`${process.env.API_URL}/sections`);
  // ! Throwing fails the build, so an unreachable API can never publish a page without Sections.
  if (!response.ok) {
    throw new Error(`Sections request failed with ${response.status}`);
  }
  return sectionsSchema.parse(await response.json());
}
