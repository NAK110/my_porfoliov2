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
  await db.education.deleteMany();
});
afterEach(() => vi.unstubAllGlobals());
afterAll(() => db.$disconnect());

const degree = {
  title: 'BSc in Mathematics',
  institution: 'University of London',
  url: 'https://london.example.com',
  startDate: '2022-01',
  endDate: '2025-08',
  hidden: false,
};
const diploma = {
  title: 'English Diploma',
  institution: 'Language Centre',
  url: '',
  startDate: '2018',
  endDate: '2021',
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
    [method](`/owner/education${path}`)
    .set('Origin', portalUrl)
    .set('Cookie', cookie)
    .send(body);
}

async function add(entry: typeof degree): Promise<number> {
  const response = await asOwner('post', '', entry);
  return response.body.education.at(-1).id;
}

async function publicEntries() {
  return (await request(app).get('/education')).body;
}

async function publicTitles() {
  return (await publicEntries()).map((entry: { title: string }) => entry.title);
}

test('the Owner adds Entries and visitors read them in the order added', async () => {
  await add(degree);
  const response = await asOwner('post', '', diploma);

  expect(response.status).toBe(201);
  expect(response.body.refreshed).toBe(true);
  expect(await publicEntries()).toEqual([
    {
      id: expect.any(Number),
      title: degree.title,
      institution: degree.institution,
      url: degree.url,
      startDate: '2022-01',
      endDate: '2025-08',
    },
    {
      id: expect.any(Number),
      title: diploma.title,
      institution: diploma.institution,
      url: null,
      startDate: '2018',
      endDate: '2021',
    },
  ]);
});

test('a hidden Entry is absent from public responses, not from the Owner’s', async () => {
  await add(degree);
  await add({ ...diploma, hidden: true });

  const owner = await asOwner('get', '');

  expect(await publicTitles()).toEqual([degree.title]);
  expect(owner.body).toMatchObject([
    { title: degree.title },
    { title: diploma.title, hidden: true },
  ]);
});

test('the Owner edits and hides an Entry', async () => {
  const id = await add(degree);

  await asOwner('put', `/${id}`, { ...degree, title: 'Renamed' });
  expect(await publicTitles()).toEqual(['Renamed']);

  await asOwner('put', `/${id}`, { ...degree, hidden: true });
  expect(await publicEntries()).toEqual([]);
});

test('the Owner reorders Entries, and a stale order is refused', async () => {
  const first = await add(degree);
  const second = await add(diploma);

  const response = await asOwner('put', '/order', { ids: [second, first] });
  const stale = await asOwner('put', '/order', { ids: [first] });

  expect(response.status).toBe(200);
  expect(stale.status).toBe(400);
  expect(await publicTitles()).toEqual([diploma.title, degree.title]);
});

test('the Owner deletes an Entry, and a later one goes to the end', async () => {
  const first = await add(degree);
  await add(diploma);

  await asOwner('delete', `/${first}`);
  await add(degree);

  expect(await publicTitles()).toEqual([diploma.title, degree.title]);
});

test('every change asks the site to refresh', async () => {
  const id = await add(degree);
  await asOwner('put', `/${id}`, diploma);
  await asOwner('put', '/order', { ids: [id] });
  await asOwner('delete', `/${id}`);

  expect(refreshedTags).toEqual(Array(4).fill('education'));
});

test.each([
  ['title', '  '],
  ['institution', ''],
  ['url', 'javascript:alert(1)'],
  ['startDate', ''],
  ['startDate', '2022-13'],
  ['endDate', '22'],
  ['endDate', '2021'],
  ['hidden', 'yes'],
])('a rejected Entry names %s as the wrong field', async (field, value) => {
  const response = await asOwner('post', '', { ...degree, [field]: value });

  expect(response.status).toBe(400);
  expect(Object.keys(response.body.fields)).toEqual([field]);
  expect(await publicEntries()).toEqual([]);
});

test.each([
  ['2022', '2022-05'],
  ['2022-05', '2022'],
  ['2022-05', ''],
])('a period from %s to "%s" is accepted', async (startDate, endDate) => {
  const response = await asOwner('post', '', {
    ...degree,
    startDate,
    endDate,
  });

  expect(response.status).toBe(201);
  expect(await publicEntries()).toMatchObject([
    { startDate, endDate: endDate || null },
  ]);
});

test.each(['999999', 'abc'])('there is no Entry %s', async id => {
  expect((await asOwner('put', `/${id}`, degree)).status).toBe(404);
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
      [method](`/owner/education${path}`)
      .set('Origin', portalUrl)
      .send(degree);
    const other = await asOwner(method, path, degree, '2002');

    expect(visitor.status).toBe(401);
    expect(other.status).toBe(403);
    expect(await publicEntries()).toEqual([]);
  }
);
