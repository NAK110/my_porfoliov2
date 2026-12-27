import { createApp } from './app';
import { createDb } from './shared/db';
import { requireEnv } from './shared/env';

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
}).listen(port, () => {
  console.log(`API listening on http://localhost:${port}`);
});
