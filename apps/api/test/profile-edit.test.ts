import request from 'supertest';
import {
  afterAll,
  afterEach,
  beforeEach,
  expect,
  inject,
  test,
  vi,
} from 'vitest';
import { createApp } from '../src/app';
import { createDb } from '../src/shared/db';
import { appConfig, ownerGithubId, portalUrl, siteUrl } from './config';
import { testSignIn, testSignInCookies } from './test-sign-in';

const db = createDb(inject('databaseUrl'));
const app = createApp(db, { ...appConfig, plugins: [testSignIn()] });

const stored = {
  name: 'Ada Lovelace',
  headline: 'Programmer',
  location: 'London',
  introduction: 'I write programs.',
  email: 'ada@example.com',
  portrait: '/portrait.jpg',
  pageTitle: 'Ada Lovelace | Programmer',
  pageDescription: 'Ada Lovelace is a programmer.',
  resume: '/resume.pdf',
};

const { portrait, resume, ...editable } = stored;
const edit = { ...editable, headline: 'Analyst', location: 'Turin' };

// * Stands in for the public site, and records what the API asks of it.
let siteCalls: Request[];
let siteAnswers: () => Response;

beforeEach(async () => {
  siteCalls = [];
  siteAnswers = () => Response.json({ revalidated: true });
  vi.stubGlobal('fetch', async (input: string | URL, init?: RequestInit) => {
    siteCalls.push(new Request(input, init));
    return siteAnswers();
  });
  await db.profile.deleteMany();
  await db.profile.create({ data: stored });
});
afterEach(() => vi.unstubAllGlobals());
afterAll(() => db.$disconnect());

async function save(body: object, githubId = ownerGithubId) {
  const cookie = await testSignInCookies(app, githubId);
  return request(app)
    .put('/owner/profile')
    .set('Origin', portalUrl)
    .set('Cookie', cookie)
    .send(body);
}

async function publicProfile() {
  return (await request(app).get('/profile')).body;
}

test('the Owner saves the Profile and visitors read the change', async () => {
  const response = await save(edit);

  expect(response.status).toBe(200);
  expect(response.body.profile).toEqual({ ...stored, ...edit });
  expect(await publicProfile()).toEqual({ ...stored, ...edit });
});

test('a save asks the site to refresh the Profile, with the secret', async () => {
  const response = await save(edit);

  expect(response.body.refreshed).toBe(true);
  expect(siteCalls).toHaveLength(1);
  const call = siteCalls[0]!;
  expect(call.method).toBe('POST');
  expect(call.url).toBe(`${siteUrl}/api/revalidate`);
  expect(call.headers.get('authorization')).toBe('Bearer revalidate-secret');
  expect(await call.json()).toEqual({ tag: 'profile' });
});

test.each([
  ['answers with an error', () => new Response(null, { status: 500 })],
  [
    'cannot be reached',
    (): Response => {
      throw new TypeError('fetch failed');
    },
  ],
])('the save still succeeds when the site %s', async (_case, answer) => {
  siteAnswers = answer;

  const response = await save(edit);

  expect(response.status).toBe(200);
  expect(response.body.refreshed).toBe(false);
  expect(await publicProfile()).toMatchObject({ headline: 'Analyst' });
});

test.each([
  ['name', ''],
  ['headline', '   '],
  ['location', ''],
  ['introduction', ''],
  ['email', 'ada at example.com'],
  ['pageTitle', ''],
  ['pageDescription', 42],
])('a rejected save names %s as the wrong field', async (field, value) => {
  const response = await save({ ...edit, [field]: value });

  expect(response.status).toBe(400);
  expect(Object.keys(response.body.fields)).toEqual([field]);
  expect(await publicProfile()).toEqual(stored);
  expect(siteCalls).toHaveLength(0);
});

test('a save cannot replace the portrait or résumé', async () => {
  await save({ ...edit, portrait: '/other.jpg', resume: '/other.pdf' });

  expect(await publicProfile()).toMatchObject({ portrait, resume });
});

test('a visitor cannot save', async () => {
  const response = await request(app)
    .put('/owner/profile')
    .set('Origin', portalUrl)
    .send(edit);

  expect(response.status).toBe(401);
  expect(await publicProfile()).toEqual(stored);
});

test('another account cannot save', async () => {
  const response = await save(edit, '2002');

  expect(response.status).toBe(403);
  expect(await publicProfile()).toEqual(stored);
});
