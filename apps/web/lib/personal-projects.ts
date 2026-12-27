import { personalProjectsSchema } from '@portfolio/contracts';
import { cacheLife, cacheTag } from 'next/cache';

export async function getPersonalProjects() {
  'use cache';
  cacheTag('personal-projects', 'sections');
  // * The long expiry keeps serving the last good copy while the API or database is down.
  cacheLife({ stale: 300, revalidate: 3600, expire: 31_536_000 });

  const response = await fetch(`${process.env.API_URL}/personal-projects`);
  // ! Throwing fails the build, so an unreachable API can never publish a page without projects.
  if (!response.ok) {
    throw new Error(`Personal projects request failed with ${response.status}`);
  }
  return personalProjectsSchema.parse(await response.json());
}
