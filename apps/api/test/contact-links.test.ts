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
  await db.contactLink.deleteMany();
});
afterEach(() => vi.unstubAllGlobals());
afterAll(() => db.$disconnect());

const github = {
  label: 'GitHub',
  url: 'https://github.com/ada',
  hidden: false,
};
const blog = { label: 'Blog', url: 'https://ada.example.com', hidden: false };

async function asOwner(
  method: 'get' | 'post' | 'put' | 'delete',
  path: string,
  body?: object,
  githubId = ownerGithubId
) {
  const cookie = await testSignInCookies(app, githubId);
  return request(app)
    [method](`/owner/contact-links${path}`)
    .set('Origin', portalUrl)
    .set('Cookie', cookie)
    .send(body);
}

async function add(link: typeof github): Promise<number> {
  const response = await asOwner('post', '', link);
  return response.body.links.at(-1).id;
}

async function publicLinks() {
  return (await request(app).get('/contact-links')).body;
}

async function publicLabels() {
  return (await publicLinks()).map((link: { label: string }) => link.label);
}

test('the Owner adds links and visitors read them in the order added', async () => {
  await add(github);
  const response = await asOwner('post', '', blog);

  expect(response.status).toBe(201);
  expect(response.body.refreshed).toBe(true);
  expect(await publicLinks()).toEqual([
    { id: expect.any(Number), label: 'GitHub', url: github.url },
    { id: expect.any(Number), label: 'Blog', url: blog.url },
  ]);
});

test('a hidden link is absent from public responses, not from the Owner’s', async () => {
  await add(github);
  await add({ ...blog, hidden: true });

  const owner = await asOwner('get', '');

  expect(await publicLabels()).toEqual(['GitHub']);
  expect(owner.body).toMatchObject([github, { ...blog, hidden: true }]);
});

test('the Owner edits and hides a link', async () => {
  const id = await add(github);

  await asOwner('put', `/${id}`, { ...github, label: 'Code' });
  expect(await publicLabels()).toEqual(['Code']);

  await asOwner('put', `/${id}`, { ...github, hidden: true });
  expect(await publicLinks()).toEqual([]);
});

test('the Owner reorders links', async () => {
  const first = await add(github);
  const second = await add(blog);

  const response = await asOwner('put', '/order', { ids: [second, first] });

  expect(response.status).toBe(200);
  expect(await publicLabels()).toEqual(['Blog', 'GitHub']);
});

test.each([
  ['leaves a link out', (a: number) => [a]],
  ['repeats a link', (a: number) => [a, a]],
  ['names an unknown link', (a: number, b: number) => [a, b + 1000]],
])('an order that %s is refused', async (_case, order) => {
  const first = await add(github);
  const second = await add(blog);

  const response = await asOwner('put', '/order', {
    ids: order(first, second),
  });

  expect(response.status).toBe(400);
  expect(await publicLabels()).toEqual(['GitHub', 'Blog']);
});

test('the Owner deletes a link, and a later one goes to the end', async () => {
  const first = await add(github);
  await add(blog);

  await asOwner('delete', `/${first}`);
  await add(github);

  expect(await publicLabels()).toEqual(['Blog', 'GitHub']);
});

test('every change asks the site to refresh the contact links', async () => {
  const id = await add(github);
  await asOwner('put', `/${id}`, blog);
  await asOwner('put', '/order', { ids: [id] });
  await asOwner('delete', `/${id}`);

  expect(refreshedTags).toEqual(Array(4).fill('contact-links'));
});

test.each([
  ['label', '  '],
  ['url', 'javascript:alert(1)'],
  ['url', 'not an address'],
  ['hidden', 'yes'],
])('a rejected link names %s as the wrong field', async (field, value) => {
  const response = await asOwner('post', '', { ...github, [field]: value });

  expect(response.status).toBe(400);
  expect(Object.keys(response.body.fields)).toEqual([field]);
  expect(await publicLinks()).toEqual([]);
});

test.each(['999999', 'abc'])('there is no link %s', async id => {
  expect((await asOwner('put', `/${id}`, github)).status).toBe(404);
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
      [method](`/owner/contact-links${path}`)
      .set('Origin', portalUrl)
      .send(github);
    const other = await asOwner(method, path, github, '2002');

    expect(visitor.status).toBe(401);
    expect(other.status).toBe(403);
    expect(await publicLinks()).toEqual([]);
  }
);
