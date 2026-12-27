import { timingSafeEqual } from 'node:crypto';
import { revalidateTag } from 'next/cache';

export async function POST(request: Request) {
  if (!hasSecret(request.headers.get('authorization'))) {
    return Response.json({ error: 'Not allowed' }, { status: 401 });
  }
  const { tag } = await request.json();
  if (typeof tag !== 'string') {
    return Response.json({ error: 'Name a tag' }, { status: 400 });
  }
  // * Expires at once: the default 'max' would show the Owner the old page on the next visit.
  revalidateTag(tag, { expire: 0 });
  return Response.json({ revalidated: true });
}

function hasSecret(header: string | null) {
  const secret = process.env.REVALIDATE_SECRET;
  // ! An unset secret must refuse everyone, not accept "Bearer undefined".
  if (!secret || !header) return false;
  const expected = Buffer.from(`Bearer ${secret}`);
  const given = Buffer.from(header);
  return given.length === expected.length && timingSafeEqual(given, expected);
}
