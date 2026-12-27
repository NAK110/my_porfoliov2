import { orderSchema } from '@portfolio/contracts';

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
