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
  await db.personalProject.deleteMany();
});
afterEach(() => vi.unstubAllGlobals());
afterAll(() => db.$disconnect());

const live = {
  label: 'Live',
  url: 'https://engine.example.com',
  hidden: false,
};
const code = {
  label: 'Code',
  url: 'https://github.com/ada/engine',
  hidden: false,
};
const engine = {
  name: 'Engine',
  summary: 'Computes tables.',
  links: [live, code],
  hidden: false,
};
const notes = {
  name: 'Notes',
  summary: 'Explains the engine.',
  links: [],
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
    [method](`/owner/personal-projects${path}`)
    .set('Origin', portalUrl)
    .set('Cookie', cookie)
    .send(body);
}

async function add(project: object): Promise<number> {
  const response = await asOwner('post', '', project);
  return response.body.projects.at(-1).id;
}

async function publicProjects() {
  return (await request(app).get('/personal-projects')).body;
}

async function publicNames() {
  return (await publicProjects()).map(
    (project: { name: string }) => project.name
  );
}

test('the Owner adds projects and visitors read them with their links, in order', async () => {
  await add(engine);
  const response = await asOwner('post', '', notes);

  expect(response.status).toBe(201);
  expect(response.body.refreshed).toBe(true);
  expect(await publicProjects()).toEqual([
    {
      id: expect.any(Number),
      name: 'Engine',
      summary: 'Computes tables.',
      links: [
        { label: 'Live', url: live.url },
        { label: 'Code', url: code.url },
      ],
    },
    {
      id: expect.any(Number),
      name: 'Notes',
      summary: 'Explains the engine.',
      links: [],
    },
  ]);
});

test('hidden projects and links are absent from public responses, not from the Owner’s', async () => {
  await add({ ...engine, links: [{ ...live, hidden: true }, code] });
  await add({ ...notes, hidden: true });

  const owner = await asOwner('get', '');

  expect(await publicProjects()).toMatchObject([
    { name: 'Engine', links: [{ label: 'Code' }] },
  ]);
  expect((await publicProjects())[0].links).toHaveLength(1);
  expect(owner.body).toMatchObject([
    { name: 'Engine', links: [{ ...live, hidden: true }, code] },
    { name: 'Notes', hidden: true },
  ]);
});

test('the Owner edits a project and adds, edits, reorders and deletes its links', async () => {
  const id = await add(engine);
  const video = {
    label: 'Video',
    url: 'https://video.example.com',
    hidden: false,
  };

  await asOwner('put', `/${id}`, {
    ...engine,
    name: 'Analytical Engine',
    links: [video, { ...live, label: 'Demo' }],
  });

  expect(await publicProjects()).toMatchObject([
    {
      id,
      name: 'Analytical Engine',
      links: [{ label: 'Video' }, { label: 'Demo' }],
    },
  ]);
  expect((await publicProjects())[0].links).toHaveLength(2);
});

test('the Owner reorders projects', async () => {
  const first = await add(engine);
  const second = await add(notes);

  const response = await asOwner('put', '/order', { ids: [second, first] });

  expect(response.status).toBe(200);
  expect(await publicNames()).toEqual(['Notes', 'Engine']);
});

test('an order that leaves a project out is refused', async () => {
  const first = await add(engine);
  await add(notes);

  const response = await asOwner('put', '/order', { ids: [first] });

  expect(response.status).toBe(400);
  expect(await publicNames()).toEqual(['Engine', 'Notes']);
});

test('the Owner deletes a project, and a later one goes to the end', async () => {
  const first = await add(engine);
  await add(notes);

  await asOwner('delete', `/${first}`);
  await add(engine);

  expect(await publicNames()).toEqual(['Notes', 'Engine']);
});

test('every change asks the site to refresh the personal projects', async () => {
  const id = await add(engine);
  await asOwner('put', `/${id}`, notes);
  await asOwner('put', '/order', { ids: [id] });
  await asOwner('delete', `/${id}`);

  expect(refreshedTags).toEqual(Array(4).fill('personal-projects'));
});

test.each([
  ['name', { name: '  ' }],
  ['summary', { summary: '' }],
  ['hidden', { hidden: 'yes' }],
  ['links.1.label', { links: [live, { ...code, label: ' ' }] }],
  ['links.0.url', { links: [{ ...live, url: 'javascript:alert(1)' }] }],
])('a rejected project names %s as the wrong field', async (field, value) => {
  const response = await asOwner('post', '', { ...engine, ...value });

  expect(response.status).toBe(400);
  expect(Object.keys(response.body.fields)).toEqual([field]);
  expect(await publicProjects()).toEqual([]);
});

test.each(['999999', 'abc'])('there is no project %s', async id => {
  expect((await asOwner('put', `/${id}`, engine)).status).toBe(404);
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
      [method](`/owner/personal-projects${path}`)
      .set('Origin', portalUrl)
      .send(engine);
    const other = await asOwner(method, path, engine, '2002');

    expect(visitor.status).toBe(401);
    expect(other.status).toBe(403);
    expect(await publicProjects()).toEqual([]);
  }
);
