import {
  contactLinkEditSchema,
  contactLinksSchema,
  orderSchema,
  ownerContactLinksSchema,
} from '@portfolio/contracts';
import { Router, type Response } from 'express';
import type { Db } from '../../shared/db';
import { fieldErrors } from '../../shared/field-errors';
import type { RefreshSite } from '../../shared/refresh-site';

// * The id settles the order of two links that were added at the same moment.
const inOrder = [{ position: 'asc' as const }, { id: 'asc' as const }];

export function contactLinkRoutes(db: Db) {
  const router = Router();

  router.get('/contact-links', async (_request, response) => {
    const links = await db.contactLink.findMany({
      where: { hidden: false },
      orderBy: inOrder,
    });
    response.json(contactLinksSchema.parse(links));
  });

  return router;
}

// ! Mount only on the Owner router, which checks the session first.
export function contactLinkOwnerRoutes(db: Db, refreshSite: RefreshSite) {
  const router = Router();

  const all = async () =>
    ownerContactLinksSchema.parse(
      await db.contactLink.findMany({ orderBy: inOrder })
    );

  // * Every change answers the whole list, so the Portal never has to piece it together.
  const changed = async (response: Response, status = 200) => {
    response.status(status).json({
      links: await all(),
      refreshed: await refreshSite('contact-links'),
    });
  };

  const notFound = (response: Response) => {
    response.status(404).json({ error: 'No such contact link' });
  };

  router.get('/contact-links', async (_request, response) => {
    response.json(await all());
  });

  router.post('/contact-links', async (request, response) => {
    const link = contactLinkEditSchema.safeParse(request.body);
    if (!link.success) {
      refuse(response, fieldErrors(link.error));
      return;
    }
    const last = await db.contactLink.aggregate({ _max: { position: true } });
    await db.contactLink.create({
      data: { ...link.data, position: (last._max.position ?? 0) + 1 },
    });
    await changed(response, 201);
  });

  // * Declared before `/:id`, which would otherwise take "order" for an id.
  router.put('/contact-links/order', async (request, response) => {
    const order = orderSchema.safeParse(request.body);
    const stored = await db.contactLink.findMany({ select: { id: true } });
    const wanted = new Set(order.data?.ids);
    if (
      order.data?.ids.length !== stored.length ||
      !stored.every(({ id }) => wanted.has(id))
    ) {
      response.status(400).json({
        error: 'The list has changed. Reload and try again.',
      });
      return;
    }
    await db.$transaction(
      order.data.ids.map((id, position) =>
        db.contactLink.update({ where: { id }, data: { position } })
      )
    );
    await changed(response);
  });

  router.put('/contact-links/:id', async (request, response) => {
    const link = contactLinkEditSchema.safeParse(request.body);
    if (!link.success) {
      refuse(response, fieldErrors(link.error));
      return;
    }
    const { count } = await db.contactLink.updateMany({
      where: { id: toId(request.params.id) },
      data: link.data,
    });
    if (count === 0) {
      notFound(response);
      return;
    }
    await changed(response);
  });

  router.delete('/contact-links/:id', async (request, response) => {
    const { count } = await db.contactLink.deleteMany({
      where: { id: toId(request.params.id) },
    });
    if (count === 0) {
      notFound(response);
      return;
    }
    await changed(response);
  });

  return router;
}

function refuse(response: Response, fields: Record<string, string>) {
  response.status(400).json({ error: 'The link was not saved', fields });
}

// * Ids start at 1, so 0 matches nothing. Anything that is not an id in range becomes 0.
function toId(value: unknown) {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 && id < 2 ** 31 ? id : 0;
}
