import { profileSchema } from '@portfolio/contracts';
import { Router } from 'express';
import type { Db } from '../../shared/db';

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
