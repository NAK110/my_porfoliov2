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
import { appConfig, ownerGithubId, portalUrl } from './config';
import { testSignIn, testSignInCookies } from './test-sign-in';

const db = createDb(inject('databaseUrl'));
const app = createApp(db, { ...appConfig, plugins: [testSignIn()] });

let refreshedTags: string[];

beforeEach(async () => {
  refreshedTags = [];
  vi.stubGlobal('fetch', async (_input: unknown, init: RequestInit) => {
    refreshedTags.push(JSON.parse(String(init.body)).tag);
    return Response.json({ revalidated: true });
  });
  await db.achievement.deleteMany();
});
afterEach(() => vi.unstubAllGlobals());
afterAll(() => db.$disconnect());

const prize = {
  title: 'First prize, Analytical Engine Contest',
  organisation: 'Royal Society',
  url: 'https://prize.example.com',
  date: '2024',
  hidden: false,
};
const course = {
  title: 'Compiler Course',
  organisation: 'Night School',
  url: '',
  date: '2023-06',
  hidden: false,
};

async function asOwner(
  method: 'get' | 'post' | 'put' | 'delete',
  path: string,
  body?: object,
  githubId = ownerGithubId
) {
  const cookie = await testSignInCookies(app, githubId);
  return request(app)
    [method](`/owner/achievements${path}`)
    .set('Origin', portalUrl)
    .set('Cookie', cookie)
    .send(body);
}

async function add(entry: typeof prize): Promise<number> {
  const response = await asOwner('post', '', entry);
  return response.body.achievements.at(-1).id;
}

async function publicEntries() {
  return (await request(app).get('/achievements')).body;
}

async function publicTitles() {
  return (await publicEntries()).map((entry: { title: string }) => entry.title);
}

test('the Owner adds Entries and visitors read them in the order added', async () => {
  await add(prize);
  const response = await asOwner('post', '', course);

  expect(response.status).toBe(201);
  expect(response.body.refreshed).toBe(true);
  expect(await publicEntries()).toEqual([
    {
      id: expect.any(Number),
      title: prize.title,
      organisation: prize.organisation,
      url: prize.url,
      date: '2024',
    },
    {
      id: expect.any(Number),
      title: course.title,
      organisation: course.organisation,
      url: null,
      date: '2023-06',
    },
  ]);
});

test('a hidden Entry is absent from public responses, not from the Owner’s', async () => {
  await add(prize);
  await add({ ...course, hidden: true });

  const owner = await asOwner('get', '');

  expect(await publicTitles()).toEqual([prize.title]);
  expect(owner.body).toMatchObject([
    { title: prize.title },
    { title: course.title, hidden: true },
  ]);
});

test('the Owner edits and hides an Entry', async () => {
  const id = await add(prize);

  await asOwner('put', `/${id}`, { ...prize, title: 'Renamed' });
  expect(await publicTitles()).toEqual(['Renamed']);

  await asOwner('put', `/${id}`, { ...prize, hidden: true });
  expect(await publicEntries()).toEqual([]);
});

test('the Owner reorders Entries, and a stale order is refused', async () => {
  const first = await add(prize);
  const second = await add(course);

  const response = await asOwner('put', '/order', { ids: [second, first] });
  const stale = await asOwner('put', '/order', { ids: [first] });

  expect(response.status).toBe(200);
  expect(stale.status).toBe(400);
  expect(await publicTitles()).toEqual([course.title, prize.title]);
});

test('the Owner deletes an Entry, and a later one goes to the end', async () => {
  const first = await add(prize);
  await add(course);

  await asOwner('delete', `/${first}`);
  await add(prize);

  expect(await publicTitles()).toEqual([course.title, prize.title]);
});

test('every change asks the site to refresh', async () => {
  const id = await add(prize);
  await asOwner('put', `/${id}`, course);
  await asOwner('put', '/order', { ids: [id] });
  await asOwner('delete', `/${id}`);

  expect(refreshedTags).toEqual(Array(4).fill('achievements'));
});

test.each([
  ['title', '  '],
  ['organisation', ''],
  ['url', 'javascript:alert(1)'],
  ['date', ''],
  ['date', '2024-00'],
  ['date', 'June 2024'],
  ['hidden', 'yes'],
])('a rejected Entry names %s as the wrong field', async (field, value) => {
  const response = await asOwner('post', '', { ...prize, [field]: value });

  expect(response.status).toBe(400);
  expect(Object.keys(response.body.fields)).toEqual([field]);
  expect(await publicEntries()).toEqual([]);
});

test.each(['999999', 'abc'])('there is no Entry %s', async id => {
  expect((await asOwner('put', `/${id}`, prize)).status).toBe(404);
  expect((await asOwner('delete', `/${id}`)).status).toBe(404);
});

test.each([
  ['get', ''],
  ['post', ''],
  ['put', '/order'],
  ['put', '/1'],
  ['delete', '/1'],
] as const)(
  'a visitor and another account cannot %s %s',
  async (method, path) => {
    const visitor = await request(app)
      [method](`/owner/achievements${path}`)
      .set('Origin', portalUrl)
      .send(prize);
    const other = await asOwner(method, path, prize, '2002');

    expect(visitor.status).toBe(401);
    expect(other.status).toBe(403);
    expect(await publicEntries()).toEqual([]);
  }
);
