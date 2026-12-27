import express from 'express';
import helmet from 'helmet';
import {
  authRoutes,
  createAuth,
  ownerRouter,
  type AuthConfig,
} from './modules/auth';
import { profileOwnerRoutes, profileRoutes } from './modules/profile';
import { portalCorsOnly } from './shared/cors';
import type { Db } from './shared/db';
import { createSiteRefresh, type SiteConfig } from './shared/refresh-site';

export type AppConfig = AuthConfig & SiteConfig;

export function createApp(db: Db, config: AppConfig) {
  const auth = createAuth(config);
  const app = express();
  app.use(helmet());
  app.use(portalCorsOnly(config.portalUrl));
  app.use(authRoutes(auth));
  app.use(profileRoutes(db));

  const owner = ownerRouter(auth, config.ownerGithubId);
  owner.use(profileOwnerRoutes(db, createSiteRefresh(config)));
  app.use('/owner', owner);

  return app;
}
