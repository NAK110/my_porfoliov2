import { betterAuth, type BetterAuthPlugin } from 'better-auth';

export type AuthConfig = {
  apiUrl: string;
  portalUrl: string;
  secret: string;
  githubClientId: string;
  githubClientSecret: string;
  ownerGithubId: string;
  cookieDomain?: string;
  plugins?: BetterAuthPlugin[];
};

const SEVEN_DAYS = 7 * 24 * 60 * 60;

export function createAuth(config: AuthConfig) {
  return betterAuth({
    baseURL: config.apiUrl,
    secret: config.secret,
    trustedOrigins: [config.portalUrl],
    socialProviders: {
      github: {
        clientId: config.githubClientId,
        clientSecret: config.githubClientSecret,
        // * Lets someone signed in to the wrong account choose another one.
        prompt: 'select_account',
        // * The user's id is random without a database, so the GitHub id travels in the session.
        mapProfileToUser: profile => ({ githubId: String(profile.id) }),
      },
    },
    user: {
      additionalFields: { githubId: { type: 'string' } },
      // * Runs on every sign-in, and sends a refused account back to the Portal with the code.
      validateUserInfo: ({ user }) => {
        if (user.githubId !== config.ownerGithubId) {
          return { error: 'account_not_allowed' };
        }
      },
    },
    // ! Without this a signed-in caller could rewrite githubId.
    disabledPaths: ['/update-user'],
    // * Without a database the cached session lives as long as expiresIn, in an encrypted cookie.
    session: { expiresIn: SEVEN_DAYS, disableSessionRefresh: true },
    // * Nothing calls GitHub after sign-in, so its token is not kept in a cookie.
    account: { storeAccountCookie: false },
    advanced: {
      useSecureCookies: true,
      crossSubDomainCookies: config.cookieDomain
        ? { enabled: true, domain: config.cookieDomain }
        : undefined,
    },
    plugins: config.plugins,
  });
}

export type Auth = ReturnType<typeof createAuth>;
