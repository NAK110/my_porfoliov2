import type { AppConfig } from '../src/app';
import { fakeStorage } from './storage';

export const portalUrl = 'http://localhost:3001';
export const ownerGithubId = '1001';

export const siteUrl = 'http://site.test';

export const appConfig: AppConfig = {
  storage: fakeStorage(),
  // * A test file sends more in a minute than a visitor would.
  requestsPerMinute: 100_000,
  siteUrl,
  revalidateSecret: 'revalidate-secret',
  apiUrl: 'http://localhost:4000',
  portalUrl,
  secret: 'a-secret-that-only-the-tests-use-000000',
  githubClientId: 'client-id',
  githubClientSecret: 'client-secret',
  ownerGithubId,
};
