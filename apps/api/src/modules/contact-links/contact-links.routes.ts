import {
  contactLinkEditSchema,
  contactLinksSchema,
  ownerContactLinksSchema,
} from '@portfolio/contracts';
import { Router, type Response } from 'express';
import type { Db, DbClient } from '../../shared/db';
import { fieldErrors } from '../../shared/field-errors';
import {
  inOrder,
  listAnswers,
  orderRoute,
  positionAfter,
  toId,
} from '../../shared/ordered-list';
import type { RefreshSite } from '../../shared/refresh-site';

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

export async function listContactLinks(db: DbClient) {
  return ownerContactLinksSchema.parse(
    await db.contactLink.findMany({ orderBy: inOrder })
  );
}

// ! Mount only on the Owner router, which checks the session first.
export function contactLinkOwnerRoutes(db: Db, refreshSite: RefreshSite) {
  const router = Router();

  const all = () => listContactLinks(db);

  const { changed, changedOne } = listAnswers(
    'links',
    all,
    () => refreshSite('contact-links'),
    'No such contact link'
  );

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
      data: { ...link.data, position: positionAfter(last) },
    });
    await changed(response, 201);
  });

  orderRoute(
    router,
    '/contact-links',
    db,
    changed,
    () => db.contactLink.findMany({ select: { id: true } }),
    (id, position) =>
      db.contactLink.update({ where: { id }, data: { position } })
  );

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
    await changedOne(response, count);
  });

  router.delete('/contact-links/:id', async (request, response) => {
    const { count } = await db.contactLink.deleteMany({
      where: { id: toId(request.params.id) },
    });
    await changedOne(response, count);
  });

  return router;
}

function refuse(response: Response, fields: Record<string, string>) {
  response.status(400).json({ error: 'The link was not saved', fields });
}
