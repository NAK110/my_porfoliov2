import type { CacheTag } from '@portfolio/contracts';
import { cacheLife, cacheTag } from 'next/cache';

// ! Call only from inside a 'use cache' function, which the tags and the lifetime apply to.
export async function fetchContent<Content>(
  path: string,
  schema: { parse: (body: unknown) => Content },
  ...tags: CacheTag[]
) {
  cacheTag(...tags);
  // * The long expiry keeps serving the last good copy while the API or database is down.
  cacheLife({ stale: 300, revalidate: 3600, expire: 31_536_000 });

  const response = await fetch(`${process.env.API_URL}${path}`);
  // ! Throwing fails the build, so an unreachable API can never publish a page with content missing.
  if (!response.ok) {
    throw new Error(`${path} failed with ${response.status}`);
  }
  return schema.parse(await response.json());
}
