import { profileSchema } from '@portfolio/contracts';
import { cacheLife, cacheTag } from 'next/cache';

export async function getProfile() {
  'use cache';
  cacheTag('profile');
  // * The long expiry keeps serving the last good copy while the API or database is down.
  cacheLife({ stale: 300, revalidate: 3600, expire: 31_536_000 });

  const response = await fetch(`${process.env.API_URL}/profile`);
  // ! Throwing fails the build, so an unreachable API can never publish an empty page.
  if (!response.ok) {
    throw new Error(`Profile request failed with ${response.status}`);
  }
  return profileSchema.parse(await response.json());
}
