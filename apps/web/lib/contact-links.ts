import { contactLinksSchema } from '@portfolio/contracts';
import { cacheLife, cacheTag } from 'next/cache';

export async function getContactLinks() {
  'use cache';
  cacheTag('contact-links');
  // * The long expiry keeps serving the last good copy while the API or database is down.
  cacheLife({ stale: 300, revalidate: 3600, expire: 31_536_000 });

  const response = await fetch(`${process.env.API_URL}/contact-links`);
  // ! Throwing fails the build, so an unreachable API can never publish a page without links.
  if (!response.ok) {
    throw new Error(`Contact links request failed with ${response.status}`);
  }
  return contactLinksSchema.parse(await response.json());
}
