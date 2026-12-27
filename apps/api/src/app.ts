import express from 'express';
import helmet from 'helmet';
import { profileRoutes } from './modules/profile';
import type { Db } from './shared/db';

export function createApp(db: Db) {
  const app = express();
  app.use(helmet());
  app.use(profileRoutes(db));

  return app;
}
