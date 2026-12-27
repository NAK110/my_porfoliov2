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
import type { FileStorage } from './shared/storage';

export type AppConfig = AuthConfig &
  SiteConfig & {
    storage: FileStorage;
  };

export function createApp(db: Db, config: AppConfig) {
  const auth = createAuth(config);
  const app = express();
  app.use(helmet());
  app.use(portalCorsOnly(config.portalUrl));
  app.use(authRoutes(auth));
  app.use(profileRoutes(db));

  const owner = ownerRouter(auth, config.ownerGithubId);
  const refreshSite = createSiteRefresh(config);
  owner.use(profileOwnerRoutes(db, refreshSite, config.storage));
  app.use('/owner', owner);

  return app;
}
