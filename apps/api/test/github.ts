import type { Express } from 'express';
import request from 'supertest';
import { vi } from 'vitest';

// * Stands in for github.com, so the real sign-in flow runs without the network.
export function fakeGithub(account: { id: number; login: string }) {
  vi.stubGlobal('fetch', async (input: string | URL | Request) => {
    const url = String(input instanceof Request ? input.url : input);
    if (url.startsWith('https://github.com/login/oauth/access_token')) {
      return Response.json({ access_token: 'token', token_type: 'bearer' });
    }
    if (url === 'https://api.github.com/user') return Response.json(account);
    if (url === 'https://api.github.com/user/emails') {
      const email = `${account.login}@example.com`;
      return Response.json([{ email, primary: true, verified: true }]);
    }
    throw new Error(`Unexpected request to ${url}`);
  });
}

export async function signInWithGithub(app: Express, portalUrl: string) {
  const started = await request(app)
    .post('/api/auth/sign-in/social')
    .set('Origin', portalUrl)
    .send({
      provider: 'github',
      callbackURL: portalUrl,
      errorCallbackURL: `${portalUrl}/sign-in`,
    });
  const state = new URL(started.body.url).searchParams.get('state')!;
  // * Supertest's agent does not send Secure cookies over http, so they are passed on by hand.
  const finished = await request(app)
    .get('/api/auth/callback/github')
    .query({ code: 'code', state })
    .set('Cookie', cookiesOf(started).join('; '));

  return { redirect: finished.headers.location!, cookies: cookiesOf(finished) };
}

function cookiesOf(response: request.Response) {
  const set = (response.headers['set-cookie'] ?? []) as unknown as string[];
  return set
    .filter(cookie => !/max-age=0/i.test(cookie))
    .map(cookie => cookie.split(';')[0]!);
}
