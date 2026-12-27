import {
  educationEditSchema,
  ownerEducationListSchema,
  educationListSchema,
  type EducationEdit,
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
import { visibleSections } from '../sections';

export function educationRoutes(db: Db) {
  const router = Router();

  router.get('/education', async (_request, response) => {
    if (!(await visibleSections(db)).includes('education')) {
      response.json([]);
      return;
    }
    const entries = await db.education.findMany({
      where: { hidden: false },
      orderBy: inOrder,
    });
    response.json(educationListSchema.parse(entries));
  });

  return router;
}

export async function listEducation(db: DbClient) {
  return ownerEducationListSchema.parse(
    await db.education.findMany({ orderBy: inOrder })
  );
}

// ! Mount only on the Owner router, which checks the session first.
export function educationOwnerRoutes(db: Db, refreshSite: RefreshSite) {
  const router = Router();

  const all = () => listEducation(db);

  const { changed, changedOne } = listAnswers(
    'education',
    all,
    () => refreshSite('education'),
    'No such Education Entry'
  );

  router.get('/education', async (_request, response) => {
    response.json(await all());
  });

  router.post('/education', async (request, response) => {
    const entry = educationEditSchema.safeParse(request.body);
    if (!entry.success) {
      refuse(response, fieldErrors(entry.error));
      return;
    }
    const last = await db.education.aggregate({ _max: { position: true } });
    await db.education.create({
      data: { ...stored(entry.data), position: positionAfter(last) },
    });
    await changed(response, 201);
  });

  orderRoute(
    router,
    '/education',
    db,
    changed,
    () => db.education.findMany({ select: { id: true } }),
    (id, position) => db.education.update({ where: { id }, data: { position } })
  );

  router.put('/education/:id', async (request, response) => {
    const entry = educationEditSchema.safeParse(request.body);
    if (!entry.success) {
      refuse(response, fieldErrors(entry.error));
      return;
    }
    const { count } = await db.education.updateMany({
      where: { id: toId(request.params.id) },
      data: stored(entry.data),
    });
    await changedOne(response, count);
  });

  router.delete('/education/:id', async (request, response) => {
    const { count } = await db.education.deleteMany({
      where: { id: toId(request.params.id) },
    });
    await changedOne(response, count);
  });

  return router;
}

// * An empty string is how the Portal leaves an optional field out.
function stored(entry: EducationEdit) {
  return {
    ...entry,
    url: entry.url || null,
    endDate: entry.endDate || null,
  };
}

function refuse(response: Response, fields: Record<string, string>) {
  response.status(400).json({ error: 'The Entry was not saved', fields });
}
