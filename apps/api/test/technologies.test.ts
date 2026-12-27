import { siReact } from 'simple-icons';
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
import { fakeStorage, filesUrl } from './storage';
import { testSignIn, testSignInCookies } from './test-sign-in';

const db = createDb(inject('databaseUrl'));

// * The leading bytes are what identifies each type.
const png = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64'
);
const svg = Buffer.from(
  '<?xml version="1.0"?><svg xmlns="http://www.w3.org/2000/svg"><script/></svg>'
);

let storage: ReturnType<typeof fakeStorage>;
let app: ReturnType<typeof createApp>;
let refreshedTags: string[];

beforeEach(async () => {
  refreshedTags = [];
  vi.stubGlobal('fetch', async (_input: unknown, init: RequestInit) => {
    refreshedTags.push(JSON.parse(String(init.body)).tag);
    return Response.json({ revalidated: true });
  });
  storage = fakeStorage();
  app = createApp(db, { ...appConfig, storage, plugins: [testSignIn()] });
  await db.skillGroup.deleteMany();
  await db.technology.deleteMany();
});
afterEach(() => vi.unstubAllGlobals());
afterAll(() => db.$disconnect());

// * Signed in first: a supertest request is a thenable, which an async function would send at once.
let cookie: Awaited<ReturnType<typeof testSignInCookies>>;
beforeEach(async () => {
  cookie = await testSignInCookies(app, ownerGithubId);
});

function asOwner(method: 'get' | 'post' | 'put' | 'delete', path: string) {
  return request(app)
    [method](`/owner${path}`)
    .set('Origin', portalUrl)
    .set('Cookie', cookie);
}

async function technologies() {
  return (await asOwner('get', '/technologies')).body;
}

async function addTechnology(name: string): Promise<number> {
  const response = await asOwner('post', '/technologies').send({
    name,
    simpleIcon: 'react',
  });
  return response.body.technologies.find(
    (technology: { name: string }) => technology.name === name
  ).id;
}

test('the Owner adds a technology with a Simple Icons icon', async () => {
  const response = await asOwner('post', '/technologies').send({
    name: 'React',
    simpleIcon: 'react',
  });

  expect(response.status).toBe(201);
  expect(response.body.refreshed).toBe(true);
  expect(refreshedTags).toEqual(['skills']);
  expect(await technologies()).toEqual([
    {
      id: expect.any(Number),
      name: 'React',
      simpleIcon: 'react',
      icon: { path: siReact.path },
      usedIn: [],
    },
  ]);
});

test('the Owner adds a technology with an uploaded icon', async () => {
  const response = await asOwner('post', '/technologies')
    .field('name', 'AWS')
    .attach('file', png, 'aws.png');

  expect(response.status).toBe(201);
  const [stored] = storage.stored;
  expect(stored!.key).toMatch(/^technology\/[0-9a-f-]+\.png$/);
  expect((await technologies())[0]).toMatchObject({
    simpleIcon: null,
    icon: { url: `${filesUrl}/${stored!.key}` },
  });
});

test.each([
  ['no icon', { name: 'React' }, 'icon'],
  ['no name', { name: ' ', simpleIcon: 'react' }, 'name'],
  ['an unknown icon', { name: 'React', simpleIcon: 'no-such' }, 'icon'],
])('a technology with %s is refused', async (_case, body, field) => {
  const response = await asOwner('post', '/technologies').send(body);

  expect(response.status).toBe(400);
  expect(response.body.fields[field]).toEqual(expect.any(String));
  expect(await technologies()).toEqual([]);
});

test('an SVG icon is refused', async () => {
  const response = await asOwner('post', '/technologies')
    .field('name', 'AWS')
    .attach('file', svg, 'aws.svg');

  expect(response.status).toBe(400);
  expect(response.body.fields.icon).toEqual(expect.any(String));
  expect(storage.stored).toEqual([]);
});

test('two technologies cannot share a name, in any letter case', async () => {
  await addTechnology('React');

  const response = await asOwner('post', '/technologies').send({
    name: 'react',
    simpleIcon: 'react',
  });

  expect(response.status).toBe(400);
  expect(response.body.fields.name).toContain('React');
  expect(await technologies()).toHaveLength(1);
});

test('a rename keeps the icon, and a new icon replaces it', async () => {
  const id = await addTechnology('Recat');

  await asOwner('put', `/technologies/${id}`).send({ name: 'React' });
  expect(await technologies()).toMatchObject([
    { name: 'React', simpleIcon: 'react' },
  ]);

  await asOwner('put', `/technologies/${id}`)
    .field('name', 'React')
    .attach('file', png, 'react.png');
  expect(await technologies()).toMatchObject([
    { simpleIcon: null, icon: { url: expect.stringContaining(filesUrl) } },
  ]);
});

test('the Owner deletes a technology that is not in use', async () => {
  const id = await addTechnology('React');

  const response = await asOwner('delete', `/technologies/${id}`);

  expect(response.status).toBe(200);
  expect(await technologies()).toEqual([]);
});

test('the Owner searches the Simple Icons set by name', async () => {
  const response = await asOwner('get', '/simple-icons?search=React');

  expect(response.body[0]).toEqual({
    slug: 'react',
    title: 'React',
    path: siReact.path,
  });
});

test('another account cannot change technologies', async () => {
  cookie = await testSignInCookies(app, '2002');

  const response = await asOwner('post', '/technologies').send({
    name: 'React',
    simpleIcon: 'react',
  });

  expect(response.status).toBe(403);
});

test('a name is compared as written, not as a pattern', async () => {
  await addTechnology('axb');

  const response = await asOwner('post', '/technologies').send({
    name: 'a_b',
    simpleIcon: 'react',
  });

  expect(response.status).toBe(201);
});
