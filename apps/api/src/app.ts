import { profileSchema } from '@portfolio/contracts';
import express from 'express';
import helmet from 'helmet';
import type { Db } from './db';

export function createApp(db: Db) {
  const app = express();
  app.use(helmet());

  app.get('/profile', async (_request, response) => {
    const profile = await db.profile.findUnique({ where: { id: 1 } });
    if (!profile) {
      response.status(404).json({ error: 'No Profile yet' });
      return;
    }
    // * The schema drops columns that are not part of the public response, such as the id.
    response.json(profileSchema.parse(profile));
  });

  return app;
}
