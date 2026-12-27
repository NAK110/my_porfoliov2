import {
  achievementEditSchema,
  ownerAchievementsSchema,
  achievementsSchema,
  type AchievementEdit,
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

export function achievementRoutes(db: Db) {
  const router = Router();

  router.get('/achievements', async (_request, response) => {
    if (!(await visibleSections(db)).includes('achievements')) {
      response.json([]);
      return;
    }
    const entries = await db.achievement.findMany({
      where: { hidden: false },
      orderBy: inOrder,
    });
    response.json(achievementsSchema.parse(entries));
  });

  return router;
}

export async function listAchievements(db: DbClient) {
  return ownerAchievementsSchema.parse(
    await db.achievement.findMany({ orderBy: inOrder })
  );
}

// ! Mount only on the Owner router, which checks the session first.
export function achievementOwnerRoutes(db: Db, refreshSite: RefreshSite) {
  const router = Router();

  const all = () => listAchievements(db);

  const { changed, changedOne } = listAnswers(
    'achievements',
    all,
    () => refreshSite('achievements'),
    'No such Achievement'
  );

  router.get('/achievements', async (_request, response) => {
    response.json(await all());
  });

  router.post('/achievements', async (request, response) => {
    const entry = achievementEditSchema.safeParse(request.body);
    if (!entry.success) {
      refuse(response, fieldErrors(entry.error));
      return;
    }
    const last = await db.achievement.aggregate({ _max: { position: true } });
    await db.achievement.create({
      data: { ...stored(entry.data), position: positionAfter(last) },
    });
    await changed(response, 201);
  });

  orderRoute(
    router,
    '/achievements',
    db,
    changed,
    () => db.achievement.findMany({ select: { id: true } }),
    (id, position) =>
      db.achievement.update({ where: { id }, data: { position } })
  );

  router.put('/achievements/:id', async (request, response) => {
    const entry = achievementEditSchema.safeParse(request.body);
    if (!entry.success) {
      refuse(response, fieldErrors(entry.error));
      return;
    }
    const { count } = await db.achievement.updateMany({
      where: { id: toId(request.params.id) },
      data: stored(entry.data),
    });
    await changedOne(response, count);
  });

  router.delete('/achievements/:id', async (request, response) => {
    const { count } = await db.achievement.deleteMany({
      where: { id: toId(request.params.id) },
    });
    await changedOne(response, count);
  });

  return router;
}

// * An empty string is how the Portal leaves an optional field out.
function stored(entry: AchievementEdit) {
  return {
    ...entry,
    url: entry.url || null,
  };
}

function refuse(response: Response, fields: Record<string, string>) {
  response.status(400).json({ error: 'The Entry was not saved', fields });
}
