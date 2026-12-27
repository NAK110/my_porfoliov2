// * First, so that Sentry is listening before anything else is loaded.
import './shared/sentry';
import { createApp } from './app';
import { createDb } from './shared/db';
import { r2Env, requireEnv } from './shared/env';
import { logger } from './shared/logger';
import { createR2Storage } from './shared/storage';

const port = Number(process.env.PORT ?? 4000);

createApp(createDb(requireEnv('DATABASE_URL')), {
  apiUrl: requireEnv('BETTER_AUTH_URL'),
  portalUrl: requireEnv('PORTAL_URL'),
  secret: requireEnv('BETTER_AUTH_SECRET'),
  githubClientId: requireEnv('GITHUB_CLIENT_ID'),
  githubClientSecret: requireEnv('GITHUB_CLIENT_SECRET'),
  ownerGithubId: requireEnv('OWNER_GITHUB_ID'),
  cookieDomain: process.env.COOKIE_DOMAIN,
  siteUrl: requireEnv('SITE_URL'),
  revalidateSecret: requireEnv('REVALIDATE_SECRET'),
  storage: createR2Storage(r2Env()),
  behindProxy: Boolean(process.env.VERCEL),
}).listen(port, () => {
  logger.info(`API listening on http://localhost:${port}`);
});
