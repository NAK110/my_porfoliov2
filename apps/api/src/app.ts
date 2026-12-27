import express from 'express';
import helmet from 'helmet';
import {
  authRoutes,
  createAuth,
  ownerRouter,
  type AuthConfig,
} from './modules/auth';
import { profileRoutes } from './modules/profile';
import { portalCorsOnly } from './shared/cors';
import type { Db } from './shared/db';

export function createApp(db: Db, config: AuthConfig) {
  const auth = createAuth(config);
  const app = express();
  app.use(helmet());
  app.use(portalCorsOnly(config.portalUrl));
  app.use(authRoutes(auth));
  app.use(profileRoutes(db));

  app.use('/owner', ownerRouter(auth, config.ownerGithubId));

  return app;
}
