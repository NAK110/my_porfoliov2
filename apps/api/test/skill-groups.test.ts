import { siReact, siVuedotjs } from 'simple-icons';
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
// * Signed in first: a supertest request is a thenable, which an async function would send at once.
let cookie: Awaited<ReturnType<typeof testSignInCookies>>;
let react: number;
let vue: number;

beforeEach(async () => {
  refreshedTags = [];
  vi.stubGlobal('fetch', async (_input: unknown, init: RequestInit) => {
    refreshedTags.push(JSON.parse(String(init.body)).tag);
    return Response.json({ revalidated: true });
  });
  await db.skillGroup.deleteMany();
  await db.technology.deleteMany();
  cookie = await testSignInCookies(app, ownerGithubId);
  react = await addTechnology('React', 'react');
  vue = await addTechnology('Vue', 'vuedotjs');
  refreshedTags = [];
});
afterEach(() => vi.unstubAllGlobals());
afterAll(() => db.$disconnect());

function asOwner(method: 'get' | 'post' | 'put' | 'delete', path: string) {
  return request(app)
    [method](`/owner${path}`)
    .set('Origin', portalUrl)
    .set('Cookie', cookie);
}

async function addTechnology(name: string, simpleIcon: string) {
  const response = await asOwner('post', '/technologies').send({
    name,
    simpleIcon,
  });
  return response.body.technologies.find(
    (technology: { name: string }) => technology.name === name
  ).id as number;
}

async function addGroup(
  name: string,
  technologies: number[] = [],
  hidden = false
): Promise<number> {
  const response = await asOwner('post', '/skill-groups').send({
    name,
    hidden,
    technologies: technologies.map(id => ({ id, hidden: false })),
  });
  return response.body.groups.at(-1).id;
}

async function skills() {
  return (await request(app).get('/skills')).body;
}

// * The shape of the page: each group's name with the names of its technologies.
async function listed() {
  return (await skills()).map(
    (group: { name: string; technologies: { name: string }[] }) => [
      group.name,
      group.technologies.map(technology => technology.name),
    ]
  );
}

test('visitors read the groups and their technologies in order', async () => {
  const response = await asOwner('post', '/skill-groups').send({
    name: 'Frontend',
    hidden: false,
    technologies: [
      { id: vue, hidden: false },
      { id: react, hidden: false },
    ],
  });

  expect(response.status).toBe(201);
  expect(refreshedTags).toEqual(['skills']);
  expect(await skills()).toEqual([
    {
      id: expect.any(Number),
      name: 'Frontend',
      technologies: [
        { id: vue, name: 'Vue', icon: { path: siVuedotjs.path } },
        { id: react, name: 'React', icon: { path: siReact.path } },
      ],
    },
  ]);
});

test('hidden groups and hidden technologies are kept from visitors', async () => {
  await addGroup('Secret', [react], true);
  const id = await addGroup('Frontend', [react, vue]);

  await asOwner('put', `/skill-groups/${id}`).send({
    name: 'Frontend',
    hidden: false,
    technologies: [
      { id: react, hidden: true },
      { id: vue, hidden: false },
    ],
  });

  expect(await listed()).toEqual([['Frontend', ['Vue']]]);
  const stored = (await asOwner('get', '/skill-groups')).body;
  expect(stored[1].technologies).toEqual([
    { id: react, hidden: true },
    { id: vue, hidden: false },
  ]);
});

test('the Owner reorders the groups', async () => {
  const frontend = await addGroup('Frontend', [react]);
  const backend = await addGroup('Backend', [vue]);

  const response = await asOwner('put', '/skill-groups/order').send({
    ids: [backend, frontend],
  });

  expect(response.status).toBe(200);
  expect(await listed()).toEqual([
    ['Backend', ['Vue']],
    ['Frontend', ['React']],
  ]);
});

test('an order that leaves out a group is refused', async () => {
  const frontend = await addGroup('Frontend');
  await addGroup('Backend');

  const response = await asOwner('put', '/skill-groups/order').send({
    ids: [frontend],
  });

  expect(response.status).toBe(400);
});

test('a technology in use cannot be deleted until it is removed', async () => {
  const id = await addGroup('Frontend', [react]);

  const refused = await asOwner('delete', `/technologies/${react}`);
  expect(refused.status).toBe(409);
  expect(refused.body.error).toContain('Frontend');
  expect(await listed()).toEqual([['Frontend', ['React']]]);

  await asOwner('put', `/skill-groups/${id}`).send({
    name: 'Frontend',
    hidden: false,
    technologies: [],
  });
  const deleted = await asOwner('delete', `/technologies/${react}`);
  expect(deleted.status).toBe(200);
});

test('deleting a group frees its technologies', async () => {
  const id = await addGroup('Frontend', [react]);

  const response = await asOwner('delete', `/skill-groups/${id}`);

  expect(response.status).toBe(200);
  expect(await skills()).toEqual([]);
  expect((await asOwner('delete', `/technologies/${react}`)).status).toBe(200);
});

test.each([
  ['a technology that is not listed', [{ id: 999_999, hidden: false }]],
  ['a technology twice', [1, 1].map(() => ({ id: 0, hidden: false }))],
])('a group with %s is refused', async (_case, technologies) => {
  const response = await asOwner('post', '/skill-groups').send({
    name: 'Frontend',
    hidden: false,
    technologies,
  });

  expect(response.status).toBe(400);
  expect(response.body.fields.technologies).toEqual(expect.any(String));
  expect(await skills()).toEqual([]);
});

test('a group that is not there cannot be saved', async () => {
  const response = await asOwner('put', '/skill-groups/999999').send({
    name: 'Frontend',
    hidden: false,
    technologies: [],
  });

  expect(response.status).toBe(404);
});

test('a group with nothing to show is kept from visitors', async () => {
  await addGroup('Empty');
  await asOwner('post', '/skill-groups').send({
    name: 'All hidden',
    hidden: false,
    technologies: [{ id: react, hidden: true }],
  });

  expect(await skills()).toEqual([]);
});
