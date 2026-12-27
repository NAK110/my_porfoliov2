import type { AppConfig } from '../src/app';

export const portalUrl = 'http://localhost:3001';
export const ownerGithubId = '1001';

export const siteUrl = 'http://site.test';

export const appConfig: AppConfig = {
  siteUrl,
  revalidateSecret: 'revalidate-secret',
  apiUrl: 'http://localhost:4000',
  portalUrl,
  secret: 'a-secret-that-only-the-tests-use-000000',
  githubClientId: 'client-id',
  githubClientSecret: 'client-secret',
  ownerGithubId,
};
