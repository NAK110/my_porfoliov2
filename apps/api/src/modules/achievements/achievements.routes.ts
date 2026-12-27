import {
  achievementEditSchema,
  ownerAchievementsSchema,
  achievementsSchema,
  type AchievementEdit,
} from '@portfolio/contracts';
import { Router, type Response } from 'express';
import type { Db } from '../../shared/db';
import { fieldErrors } from '../../shared/field-errors';
import { inOrder, newOrder, staleOrder, toId } from '../../shared/ordered-list';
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

export async function listAchievements(db: Db) {
  return ownerAchievementsSchema.parse(
    await db.achievement.findMany({ orderBy: inOrder })
  );
}

// ! Mount only on the Owner router, which checks the session first.
export function achievementOwnerRoutes(db: Db, refreshSite: RefreshSite) {
  const router = Router();

  const all = () => listAchievements(db);

  // * Every change answers the whole list, so the Portal never has to piece it together.
  const changed = async (response: Response, status = 200) => {
    response.status(status).json({
      achievements: await all(),
      refreshed: await refreshSite('achievements'),
    });
  };

  const notFound = (response: Response) => {
    response.status(404).json({ error: 'No such Achievement' });
  };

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
      data: { ...stored(entry.data), position: (last._max.position ?? 0) + 1 },
    });
    await changed(response, 201);
  });

  // * Declared before `/:id`, which would otherwise take "order" for an id.
  router.put('/achievements/order', async (request, response) => {
    const ids = newOrder(
      request.body,
      await db.achievement.findMany({ select: { id: true } })
    );
    if (!ids) {
      response.status(400).json({ error: staleOrder });
      return;
    }
    await db.$transaction(
      ids.map((id, position) =>
        db.achievement.update({ where: { id }, data: { position } })
      )
    );
    await changed(response);
  });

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
    if (count === 0) {
      notFound(response);
      return;
    }
    await changed(response);
  });

  router.delete('/achievements/:id', async (request, response) => {
    const { count } = await db.achievement.deleteMany({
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
