import { orderSchema } from '@portfolio/contracts';
import type { Response, Router } from 'express';
import type { Prisma } from '../generated/prisma/client';
import type { Db } from './db';

// * The id settles the order of two Entries that were added at the same moment.
export const inOrder = [{ position: 'asc' as const }, { id: 'asc' as const }];

// * Ids start at 1, so 0 matches nothing. Anything that is not an id in range becomes 0.
export function toId(value: unknown) {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 && id < 2 ** 31 ? id : 0;
}

export const staleOrder = 'The list has changed. Reload and try again.';

// * Answers the new order, or nothing when it does not name every stored id exactly once.
export function newOrder(body: unknown, stored: { id: number }[]) {
  const ids = orderSchema.safeParse(body).data?.ids;
  const wanted = new Set(ids);
  return ids?.length === stored.length &&
    stored.every(({ id }) => wanted.has(id))
    ? ids
    : undefined;
}

type Position = { _max: { position: number | null } };

export const positionAfter = (last: Position) => (last._max.position ?? 0) + 1;

// ! Declare before `/:id`, which would otherwise take "order" for an id.
export function orderRoute(
  router: Router,
  path: string,
  db: Db,
  changed: (response: Response) => Promise<void>,
  stored: () => PromiseLike<{ id: number }[]>,
  place: (id: number, position: number) => Prisma.PrismaPromise<unknown>
) {
  router.put(`${path}/order`, async (request, response) => {
    const ids = newOrder(request.body, await stored());
    if (!ids) {
      response.status(400).json({ error: staleOrder });
      return;
    }
    await db.$transaction(ids.map(place));
    await changed(response);
  });
}

// * Every change answers the whole list, so the Portal never has to piece it together.
export function listAnswers(
  key: string,
  all: () => Promise<unknown>,
  refresh: () => Promise<boolean>,
  missing: string
) {
  const changed = async (response: Response, status = 200) => {
    response
      .status(status)
      .json({ [key]: await all(), refreshed: await refresh() });
  };
  const notFound = (response: Response) => {
    response.status(404).json({ error: missing });
  };
  // * For a change by id, which counts no rows when there is none with that id.
  const changedOne = async (response: Response, count: number) => {
    if (count === 0) {
      notFound(response);
      return;
    }
    await changed(response);
  };
  return { changed, notFound, changedOne };
}
