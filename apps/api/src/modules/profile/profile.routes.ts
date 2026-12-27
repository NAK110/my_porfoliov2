import { profileEditSchema, profileSchema } from '@portfolio/contracts';
import { Router } from 'express';
import type { Db } from '../../shared/db';
import { fieldErrors } from '../../shared/field-errors';
import type { RefreshSite } from '../../shared/refresh-site';

export function profileRoutes(db: Db) {
  const router = Router();

  router.get('/profile', async (_request, response) => {
    const profile = await db.profile.findUnique({ where: { id: 1 } });
    if (!profile) {
      response.status(404).json({ error: 'No Profile yet' });
      return;
    }
    // * The schema drops columns that are not part of the public response, such as the id.
    response.json(profileSchema.parse(profile));
  });

  return router;
}

// ! Mount only on the Owner router, which checks the session first.
export function profileOwnerRoutes(db: Db, refreshSite: RefreshSite) {
  const router = Router();

  router.put('/profile', async (request, response) => {
    const edit = profileEditSchema.safeParse(request.body);
    if (!edit.success) {
      response.status(400).json({
        error: 'The Profile was not saved',
        fields: fieldErrors(edit.error),
      });
      return;
    }
    const [saved] = await db.profile.updateManyAndReturn({
      where: { id: 1 },
      data: edit.data,
    });
    if (!saved) {
      response.status(404).json({ error: 'No Profile yet' });
      return;
    }
    response.json({
      profile: profileSchema.parse(saved),
      refreshed: await refreshSite('profile'),
    });
  });

  return router;
}
