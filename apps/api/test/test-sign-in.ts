import type { BetterAuthPlugin } from 'better-auth';
import { createAuthEndpoint } from 'better-auth/api';
import { setSessionCookie } from 'better-auth/cookies';
import type { Express } from 'express';
import request from 'supertest';
import { z } from 'zod';
import { portalUrl } from './config';

// ! Lives under test/ so that nothing that is deployed can import it.
export function testSignIn() {
  const { NODE_ENV, VERCEL_ENV } = process.env;
  if (NODE_ENV === 'production' || VERCEL_ENV === 'production') {
    throw new Error('The test sign-in cannot be enabled in production');
  }

  return {
    id: 'test-sign-in',
    endpoints: {
      testSignIn: createAuthEndpoint(
        '/test/sign-in',
        { method: 'POST', body: z.object({ githubId: z.string() }) },
        async ctx => {
          const now = new Date();
          const user = {
            id: `test-${ctx.body.githubId}`,
            name: 'Test Owner',
            email: 'owner@example.com',
            emailVerified: true,
            createdAt: now,
            updatedAt: now,
            githubId: ctx.body.githubId,
          };
          const session = await ctx.context.internalAdapter.createSession(
            user.id
          );
          await setSessionCookie(ctx, { session: session!, user });
          return ctx.json({ ok: true });
        }
      ),
    },
  } satisfies BetterAuthPlugin;
}

export async function testSignInCookies(app: Express, githubId: string) {
  const response = await request(app)
    .post('/api/auth/test/sign-in')
    .set('Origin', portalUrl)
    .send({ githubId });
  const cookies = response.headers['set-cookie'] as unknown as string[];
  return cookies.map(cookie => cookie.split(';')[0]).join('; ');
}
