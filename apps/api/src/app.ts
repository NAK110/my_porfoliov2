import express from 'express';
import helmet from 'helmet';
import {
  achievementOwnerRoutes,
  achievementRoutes,
} from './modules/achievements';
import {
  authRoutes,
  createAuth,
  ownerRouter,
  type AuthConfig,
} from './modules/auth';
import {
  contactLinkOwnerRoutes,
  contactLinkRoutes,
} from './modules/contact-links';
import { educationOwnerRoutes, educationRoutes } from './modules/education';
import { exportOwnerRoutes } from './modules/export';
import {
  personalProjectOwnerRoutes,
  personalProjectRoutes,
} from './modules/personal-projects';
import { profileOwnerRoutes, profileRoutes } from './modules/profile';
import {
  companyWorkOwnerRoutes,
  companyWorkUsingTechnologies,
  roleOwnerRoutes,
  roleRoutes,
} from './modules/roles';
import { sectionOwnerRoutes, sectionRoutes } from './modules/sections';
import { skillOwnerRoutes, skillRoutes } from './modules/skills';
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
  app.use(sectionRoutes(db));
  app.use(contactLinkRoutes(db));
  app.use(skillRoutes(db));
  app.use(roleRoutes(db));
  app.use(personalProjectRoutes(db));
  app.use(educationRoutes(db));
  app.use(achievementRoutes(db));

  const owner = ownerRouter(auth, config.ownerGithubId);
  const refreshSite = createSiteRefresh(config);
  owner.use(profileOwnerRoutes(db, refreshSite, config.storage));
  owner.use(contactLinkOwnerRoutes(db, refreshSite));
  owner.use(sectionOwnerRoutes(db, refreshSite));
  owner.use(
    skillOwnerRoutes(
      db,
      refreshSite,
      config.storage,
      companyWorkUsingTechnologies
    )
  );
  owner.use(roleOwnerRoutes(db, refreshSite, config.storage));
  owner.use(companyWorkOwnerRoutes(db, refreshSite));
  owner.use(personalProjectOwnerRoutes(db, refreshSite));
  owner.use(educationOwnerRoutes(db, refreshSite));
  owner.use(achievementOwnerRoutes(db, refreshSite));
  owner.use(exportOwnerRoutes(db));
  app.use('/owner', owner);

  return app;
}
