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

const all = [
  'current-roles',
  'other-roles',
  'personal-projects',
  'skills',
  'education',
  'achievements',
];
const reversed = all.toReversed();

let refreshedTags: string[];

async function asOwner(
  method: 'get' | 'put',
  path: string,
  body?: object,
  githubId = ownerGithubId
) {
  const cookie = await testSignInCookies(app, githubId);
  return request(app)
    [method](`/owner/sections${path}`)
    .set('Origin', portalUrl)
    .set('Cookie', cookie)
    .send(body);
}

async function publicSections() {
  return (await request(app).get('/sections')).body;
}

// * Other test files read the same Sections, so each test leaves them as the migration made them.
async function restore() {
  await asOwner('put', '/order', { keys: all });
  for (const key of all) await asOwner('put', `/${key}`, { hidden: false });
}

beforeEach(async () => {
  vi.stubGlobal('fetch', async (_input: unknown, init: RequestInit) => {
    refreshedTags.push(JSON.parse(String(init.body)).tag);
    return Response.json({ revalidated: true });
  });
  refreshedTags = [];
  await restore();
  refreshedTags = [];
});
afterEach(async () => {
  await restore();
  vi.unstubAllGlobals();
});
// * Tagged or grouped technologies would stop other test files from clearing theirs.
afterAll(async () => {
  await db.companyWork.deleteMany();
  await db.skillGroup.deleteMany();
  await db.$disconnect();
});

test('visitors read every Section in the order the site started with', async () => {
  expect(await publicSections()).toEqual(all);
});

test('the Owner reorders the Sections', async () => {
  const response = await asOwner('put', '/order', { keys: reversed });

  expect(response.status).toBe(200);
  expect(response.body.refreshed).toBe(true);
  expect(await publicSections()).toEqual(reversed);
});

test('a hidden Section is absent from public responses, not from the Owner’s', async () => {
  await asOwner('put', '/skills', { hidden: true });

  const owner = await asOwner('get', '');

  expect(await publicSections()).toEqual(all.filter(key => key !== 'skills'));
  expect(owner.body).toEqual(
    all.map(key => ({ key, hidden: key === 'skills' }))
  );
});

test.each([
  ['leaves a Section out', all.slice(1)],
  ['repeats a Section', [...all.slice(1), all[1]]],
  ['names an unknown Section', [...all.slice(1), 'header']],
])('an order that %s is refused', async (_case, keys) => {
  const response = await asOwner('put', '/order', { keys });

  expect(response.status).toBe(400);
  expect(await publicSections()).toEqual(all);
});

test('there is no other Section to hide', async () => {
  expect((await asOwner('put', '/header', { hidden: true })).status).toBe(404);
});

test('a rejected change names hidden as the wrong field', async () => {
  const response = await asOwner('put', '/skills', { hidden: 'yes' });

  expect(response.status).toBe(400);
  expect(Object.keys(response.body.fields)).toEqual(['hidden']);
});

test('every change asks the site to refresh the Sections', async () => {
  await asOwner('put', '/order', { keys: reversed });
  await asOwner('put', '/skills', { hidden: true });

  expect(refreshedTags).toEqual(['sections', 'sections']);
});

test.each([
  ['get', ''],
  ['put', '/order'],
  ['put', '/skills'],
] as const)(
  'a visitor and another account cannot %s %s',
  async (method, path) => {
    const body = { keys: reversed, hidden: true };
    const visitor = await request(app)
      [method](`/owner/sections${path}`)
      .set('Origin', portalUrl)
      .send(body);
    const other = await asOwner(method, path, body, '2002');

    expect(visitor.status).toBe(401);
    expect(other.status).toBe(403);
    expect(await publicSections()).toEqual(all);
  }
);

async function post(path: string, body: object) {
  const cookie = await testSignInCookies(app, ownerGithubId);
  const response = await request(app)
    .post(`/owner${path}`)
    .set('Origin', portalUrl)
    .set('Cookie', cookie)
    .send(body);
  expect(response.status).toBe(201);
  return response.body;
}

async function read(path: string) {
  return (await request(app).get(path)).body;
}

const role = {
  title: 'Engineer',
  startMonth: '2024-01',
  endMonth: '',
  url: '',
  summary: '',
  hidden: false,
};

// * One visible Entry for each Section: a Role in full, a Role without Company work, and so on.
async function fill() {
  await db.companyWork.deleteMany();
  await db.role.deleteMany();
  await db.personalProject.deleteMany();
  await db.skillGroup.deleteMany();
  await db.technology.deleteMany();
  await db.education.deleteMany();
  await db.achievement.deleteMany();

  await post('/roles', { ...role, organisation: 'Engines' });
  const { roles } = await post('/roles', {
    ...role,
    organisation: 'Society',
  });
  const technology = await db.technology.create({
    data: { name: 'Looms', simpleIcon: 'svelte' },
  });
  await post('/company-work', {
    roleId: roles[0].id,
    name: 'Loom',
    summary: 'Weaves.',
    points: [],
    technologyIds: [],
    links: [],
    hidden: false,
  });
  await post('/skill-groups', {
    name: 'Tools',
    hidden: false,
    technologies: [{ id: technology.id, hidden: false }],
  });
  await post('/personal-projects', {
    name: 'Compiler',
    summary: 'Compiles.',
    hidden: false,
    links: [],
  });
  await post('/education', {
    title: 'Mathematics',
    institution: 'Night School',
    url: '',
    startDate: '2019',
    endDate: '',
    hidden: false,
  });
  await post('/achievements', {
    title: 'First prize',
    organisation: 'Royal Society',
    url: '',
    date: '2023',
    hidden: false,
  });
}

const organisations = async () =>
  (await read('/roles')).map(
    (item: { organisation: string }) => item.organisation
  );

test.each([
  ['current-roles', ['Society']],
  ['other-roles', ['Engines']],
])('hiding %s leaves only %s in the public Roles', async (key, remaining) => {
  await fill();

  await asOwner('put', `/${key}`, { hidden: true });

  expect(await organisations()).toEqual(remaining);
});

test.each([
  ['personal-projects', '/personal-projects'],
  ['skills', '/skills'],
  ['education', '/education'],
  ['achievements', '/achievements'],
])('the Entries of hidden %s are absent from %s', async (key, path) => {
  await fill();
  expect(await read(path)).toHaveLength(1);

  await asOwner('put', `/${key}`, { hidden: true });

  expect(await read(path)).toEqual([]);
});

test('the technology strip stays when Skills is hidden', async () => {
  await fill();

  await asOwner('put', '/skills', { hidden: true });

  expect(await read('/technology-strip')).toMatchObject([{ name: 'Looms' }]);
});

test('the current Role is still named when its Section is hidden', async () => {
  await fill();

  await asOwner('put', '/current-roles', { hidden: true });
  await asOwner('put', '/other-roles', { hidden: true });

  expect(await read('/current-role')).toEqual({
    organisation: 'Engines',
    title: 'Engineer',
  });
});

test('a hidden or ended Role is never the current one', async () => {
  await fill();

  await db.role.updateMany({
    where: { organisation: 'Engines' },
    data: { hidden: true },
  });
  expect(await read('/current-role')).toMatchObject({
    organisation: 'Society',
  });

  await db.role.updateMany({
    where: { organisation: 'Society' },
    data: { endMonth: '2025-01' },
  });
  expect(await read('/current-role')).toBeNull();
});
