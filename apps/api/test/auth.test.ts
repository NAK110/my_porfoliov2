import request from 'supertest';
import { afterAll, afterEach, expect, inject, test, vi } from 'vitest';
import { createApp } from '../src/app';
import { createDb } from '../src/shared/db';
import { authConfig, ownerGithubId, portalUrl } from './config';
import { fakeGithub, signInWithGithub } from './github';
import { testSignIn, testSignInCookies } from './test-sign-in';

const db = createDb(inject('databaseUrl'));
const app = createApp(db, authConfig);
const appWithTestSignIn = createApp(db, {
  ...authConfig,
  plugins: [testSignIn()],
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.useRealTimers();
});
afterAll(() => db.$disconnect());

test('the Owner signs in with GitHub and reaches the Portal', async () => {
  fakeGithub({ id: 1001, login: 'owner' });

  const { redirect, cookies } = await signInWithGithub(app, portalUrl);
  const response = await request(app)
    .get('/owner/me')
    .set('Cookie', cookies.join('; '));

  expect(redirect).toBe(portalUrl);
  expect(response.status).toBe(200);
  expect(response.body).toEqual({ name: 'owner' });
});

test('another GitHub account is told it is not allowed', async () => {
  fakeGithub({ id: 2002, login: 'stranger' });

  const { redirect, cookies } = await signInWithGithub(app, portalUrl);
  const response = await request(app)
    .get('/owner/me')
    .set('Cookie', cookies.join('; '));

  expect(redirect).toContain(`${portalUrl}/sign-in?error=account_not_allowed`);
  expect(response.status).toBe(401);
});

test('a visitor is rejected', async () => {
  const response = await request(app).get('/owner/me');

  expect(response.status).toBe(401);
});

test('the Owner can sign in again', async () => {
  fakeGithub({ id: 1001, login: 'owner' });
  await signInWithGithub(app, portalUrl);

  const { redirect } = await signInWithGithub(app, portalUrl);

  expect(redirect).toBe(portalUrl);
});

test('a session for another account is rejected', async () => {
  const cookie = await testSignInCookies(appWithTestSignIn, '2002');

  const response = await request(appWithTestSignIn)
    .get('/owner/me')
    .set('Cookie', cookie);

  expect(response.status).toBe(403);
});

test.each(['NODE_ENV', 'VERCEL_ENV'])(
  'the test sign-in cannot be enabled when %s is production',
  variable => {
    vi.stubEnv(variable, 'production');

    expect(() => testSignIn()).toThrow('production');
  }
);

test('the app has no test sign-in unless a test adds it', async () => {
  const response = await request(app)
    .post('/api/auth/test/sign-in')
    .set('Origin', portalUrl)
    .send({ githubId: ownerGithubId });

  expect(response.status).toBe(404);
});

test('the session cookie is httpOnly, secure and lasts 7 days', async () => {
  const response = await request(appWithTestSignIn)
    .post('/api/auth/test/sign-in')
    .set('Origin', portalUrl)
    .send({ githubId: ownerGithubId });

  const cookies = response.headers['set-cookie'] as unknown as string[];
  for (const cookie of cookies) {
    expect(cookie).toContain('Max-Age=604800');
    expect(cookie).toContain('HttpOnly');
    expect(cookie).toContain('Secure');
  }
});

test('the cookie is shared with the Portal subdomain', async () => {
  const shared = createApp(db, {
    ...authConfig,
    cookieDomain: 'example.com',
    plugins: [testSignIn()],
  });

  const response = await request(shared)
    .post('/api/auth/test/sign-in')
    .set('Origin', portalUrl)
    .send({ githubId: ownerGithubId });

  const cookies = response.headers['set-cookie'] as unknown as string[];
  for (const cookie of cookies) {
    expect(cookie).toContain('Domain=example.com');
  }
});

test('a session ends after 7 days, even when it was in use', async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  const day = 24 * 60 * 60 * 1000;
  const start = Date.now();
  fakeGithub({ id: 1001, login: 'owner' });
  const { cookies } = await signInWithGithub(app, portalUrl);
  let cookie = cookies.join('; ');

  vi.setSystemTime(start + 6 * day);
  const during = await request(app)
    .get('/api/auth/get-session')
    // * Without the cached copy the server reads its own record, which is where renewal happens.
    .set('Cookie', only('session_token', cookie));
  cookie = withCookiesFrom(during, cookie);
  vi.setSystemTime(start + 7 * day + 1000);
  const after = await request(app).get('/owner/me').set('Cookie', cookie);

  expect(during.body.user.githubId).toBe(ownerGithubId);
  expect(after.status).toBe(401);
});

// * Keeps the cookies a browser would hold after this response.
function withCookiesFrom(response: request.Response, cookie: string) {
  const jar = new Map(cookie.split('; ').map(pair => [nameOf(pair), pair]));
  const set = (response.headers['set-cookie'] ?? []) as unknown as string[];
  for (const header of set) {
    const pair = header.split(';')[0]!;
    jar.set(nameOf(pair), pair);
  }
  return [...jar.values()].join('; ');
}

function only(name: string, cookie: string) {
  return cookie
    .split('; ')
    .filter(pair => nameOf(pair).endsWith(name))
    .join('; ');
}

function nameOf(pair: string) {
  return pair.slice(0, pair.indexOf('='));
}

test('the Owner signs out', async () => {
  const cookie = await testSignInCookies(appWithTestSignIn, ownerGithubId);

  const response = await request(appWithTestSignIn)
    .post('/api/auth/sign-out')
    .set('Origin', portalUrl)
    .set('Cookie', cookie)
    .send({});

  expect(response.status).toBe(200);
  const cleared = response.headers['set-cookie'] as unknown as string[];
  expect(cleared).toEqual(
    expect.arrayContaining([
      expect.stringMatching(/session_token=;.*Max-Age=0/),
      expect.stringMatching(/session_data=;.*Max-Age=0/),
    ])
  );
});

test('the Portal may read responses across origins', async () => {
  const response = await request(app)
    .options('/owner/me')
    .set('Origin', portalUrl)
    .set('Access-Control-Request-Method', 'GET');

  expect(response.status).toBe(204);
  expect(response.headers['access-control-allow-origin']).toBe(portalUrl);
  expect(response.headers['access-control-allow-credentials']).toBe('true');
});

test('another origin is refused, even with the Owner signed in', async () => {
  const cookie = await testSignInCookies(appWithTestSignIn, ownerGithubId);

  const response = await request(appWithTestSignIn)
    .get('/owner/me')
    .set('Origin', 'https://other.example.com')
    .set('Cookie', cookie);

  expect(response.status).toBe(403);
  expect(response.headers['access-control-allow-origin']).toBeUndefined();
});
