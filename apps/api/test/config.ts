import type { AuthConfig } from '../src/modules/auth';

export const portalUrl = 'http://localhost:3001';
export const ownerGithubId = '1001';

export const authConfig: AuthConfig = {
  apiUrl: 'http://localhost:4000',
  portalUrl,
  secret: 'a-secret-that-only-the-tests-use-000000',
  githubClientId: 'client-id',
  githubClientSecret: 'client-secret',
  ownerGithubId,
};
