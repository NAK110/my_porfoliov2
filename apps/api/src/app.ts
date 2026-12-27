import express from 'express';
import helmet from 'helmet';
import swaggerUi from 'swagger-ui-express';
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
import { openApiDocument } from './openapi';
import { portalCorsOnly } from './shared/cors';
import type { Db } from './shared/db';
import { handleError } from './shared/handle-error';
import { limitRequests } from './shared/rate-limit';
import { createSiteRefresh, type SiteConfig } from './shared/refresh-site';
import type { FileStorage } from './shared/storage';

export type AppConfig = AuthConfig &
  SiteConfig & {
    storage: FileStorage;
    // * For each caller's address.
    requestsPerMinute?: number;
    // * Set where a proxy sits in front, so that the caller's address is read from it.
    behindProxy?: boolean;
  };

export function createApp(db: Db, config: AppConfig) {
  const auth = createAuth(config);
  const app = express();
  app.use(helmet());
  app.use(portalCorsOnly(config.portalUrl));
  if (config.behindProxy) app.set('trust proxy', 1);
  app.use(limitRequests(config.requestsPerMinute ?? 600));
  app.get('/openapi.json', (_request, response) => {
    response.json(openApiDocument);
  });
  app.use('/docs', swaggerUi.serve, swaggerUi.setup(openApiDocument));
  // * No query, so that an uptime monitor does not keep the Neon database awake.
  app.get('/health', (_request, response) => {
    response.json({ status: 'ok' });
  });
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
  app.use(handleError);

  return app;
}
