import { skillsSchema, technologyStripSchema } from '@portfolio/contracts';
import { cacheLife, cacheTag } from 'next/cache';

export async function getSkills() {
  'use cache';
  cacheTag('skills', 'sections');
  // * The long expiry keeps serving the last good copy while the API or database is down.
  cacheLife({ stale: 300, revalidate: 3600, expire: 31_536_000 });

  const response = await fetch(`${process.env.API_URL}/skills`);
  // ! Throwing fails the build, so an unreachable API can never publish a page without skills.
  if (!response.ok) {
    throw new Error(`Skills request failed with ${response.status}`);
  }
  return skillsSchema.parse(await response.json());
}

export async function getTechnologyStrip() {
  'use cache';
  cacheTag('skills');
  // * The long expiry keeps serving the last good copy while the API or database is down.
  cacheLife({ stale: 300, revalidate: 3600, expire: 31_536_000 });

  const response = await fetch(`${process.env.API_URL}/technology-strip`);
  // ! Throwing fails the build, so an unreachable API can never publish a page without the technology strip.
  if (!response.ok) {
    throw new Error(
      `The technology strip request failed with ${response.status}`
    );
  }
  return technologyStripSchema.parse(await response.json());
}
