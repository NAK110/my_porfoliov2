import {
  ownerSectionsSchema,
  sectionEditSchema,
  sectionKeySchema,
  sectionOrderSchema,
  sectionsSchema,
} from '@portfolio/contracts';
import { Router, type Response } from 'express';
import type { Db } from '../../shared/db';
import { fieldErrors } from '../../shared/field-errors';
import { staleOrder } from '../../shared/ordered-list';
import type { RefreshSite } from '../../shared/refresh-site';

const byPosition = { position: 'asc' as const };

export async function visibleSections(db: Db) {
  const sections = await db.section.findMany({
    where: { hidden: false },
    orderBy: byPosition,
  });
  return sectionsSchema.parse(sections.map(section => section.key));
}

export function sectionRoutes(db: Db) {
  const router = Router();

  router.get('/sections', async (_request, response) => {
    response.json(await visibleSections(db));
  });

  return router;
}

export async function listSections(db: Db) {
  return ownerSectionsSchema.parse(
    await db.section.findMany({ orderBy: byPosition })
  );
}

// ! Mount only on the Owner router, which checks the session first.
export function sectionOwnerRoutes(db: Db, refreshSite: RefreshSite) {
  const router = Router();

  const all = () => listSections(db);

  const changed = async (response: Response) => {
    response.json({
      sections: await all(),
      refreshed: await refreshSite('sections'),
    });
  };

  router.get('/sections', async (_request, response) => {
    response.json(await all());
  });

  // * Declared before `/:key`, which would otherwise take "order" for a key.
  router.put('/sections/order', async (request, response) => {
    const order = sectionOrderSchema.safeParse(request.body);
    if (!order.success) {
      response.status(400).json({ error: staleOrder });
      return;
    }
    await db.$transaction(
      order.data.keys.map((key, position) =>
        db.section.update({ where: { key }, data: { position } })
      )
    );
    await changed(response);
  });

  router.put('/sections/:key', async (request, response) => {
    const key = sectionKeySchema.safeParse(request.params.key);
    if (!key.success) {
      response.status(404).json({ error: 'No such Section' });
      return;
    }
    const edit = sectionEditSchema.safeParse(request.body);
    if (!edit.success) {
      response.status(400).json({
        error: 'The Section was not saved',
        fields: fieldErrors(edit.error),
      });
      return;
    }
    await db.section.update({ where: { key: key.data }, data: edit.data });
    await changed(response);
  });

  return router;
}
