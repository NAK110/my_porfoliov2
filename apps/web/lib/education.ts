import { educationListSchema } from '@portfolio/contracts';
import { cacheLife, cacheTag } from 'next/cache';

export async function getEducation() {
  'use cache';
  cacheTag('education', 'sections');
  // * The long expiry keeps serving the last good copy while the API or database is down.
  cacheLife({ stale: 300, revalidate: 3600, expire: 31_536_000 });

  const response = await fetch(`${process.env.API_URL}/education`);
  // ! Throwing fails the build, so an unreachable API can never publish a page without Education.
  if (!response.ok) {
    throw new Error(`Education request failed with ${response.status}`);
  }
  return educationListSchema.parse(await response.json());
}
