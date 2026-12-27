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
import { fakeStorage } from './storage';
import { testSignIn, testSignInCookies } from './test-sign-in';

const db = createDb(inject('databaseUrl'));

let app: ReturnType<typeof createApp>;
let refreshedTags: string[];
let roleId: number;
let typescript: number;
let redis: number;

beforeEach(async () => {
  refreshedTags = [];
  vi.stubGlobal('fetch', async (_input: unknown, init: RequestInit) => {
    refreshedTags.push(JSON.parse(String(init.body)).tag);
    return Response.json({ revalidated: true });
  });
  app = createApp(db, {
    ...appConfig,
    storage: fakeStorage(),
    plugins: [testSignIn()],
  });
  // * Company work goes with its Role.
  await db.role.deleteMany();
  await db.skillGroup.deleteMany();
  await db.technology.deleteMany();
  const added = await asOwner('post', '/roles', {
    organisation: 'Analytical Engines',
    title: 'Engineer',
    startMonth: '2024-03',
    endMonth: '',
    url: '',
    summary: '',
    hidden: false,
  });
  roleId = added.body.roles[0].id;
  typescript = await addTechnology('TypeScript', 'typescript');
  redis = await addTechnology('Redis', 'redis');
  refreshedTags = [];
});
afterEach(() => vi.unstubAllGlobals());
// * Other files clear the technologies, which Company work listing them would prevent.
afterAll(async () => {
  await db.role.deleteMany();
  await db.$disconnect();
});

async function asOwner(
  method: 'get' | 'post' | 'put' | 'delete',
  path: string,
  body?: object,
  githubId = ownerGithubId
) {
  const cookie = await testSignInCookies(app, githubId);
  return request(app)
    [method](`/owner${path}`)
    .set('Origin', portalUrl)
    .set('Cookie', cookie)
    .send(body);
}

async function addTechnology(name: string, simpleIcon: string) {
  const response = await asOwner('post', '/technologies', { name, simpleIcon });
  return response.body.technologies.find(
    (technology: { name: string }) => technology.name === name
  ).id as number;
}

function engine(changes: object = {}) {
  return {
    roleId,
    name: 'Difference engine',
    summary: 'Tabulates polynomials.',
    points: [
      { label: 'Speed', text: 'Faster than by hand.', hidden: false },
      { label: 'Draft', text: 'Not ready yet.', hidden: true },
    ],
    technologyIds: [redis, typescript],
    links: [{ label: 'Plans', url: 'https://engines.example.com/plans' }],
    hidden: false,
    ...changes,
  };
}

async function add(changes: object = {}): Promise<number> {
  const response = await asOwner('post', '/company-work', engine(changes));
  return response.body.companyWork.at(-1).id;
}

async function publicWork() {
  return (await request(app).get('/roles')).body[0].companyWork;
}

async function publicNames() {
  return (await publicWork()).map((work: { name: string }) => work.name);
}

test('visitors read Company work with its Role, without hidden points', async () => {
  const response = await asOwner('post', '/company-work', engine());

  expect(response.status).toBe(201);
  expect(response.body.refreshed).toBe(true);
  expect(refreshedTags).toEqual(['roles']);
  expect(await publicWork()).toEqual([
    {
      id: expect.any(Number),
      name: 'Difference engine',
      summary: 'Tabulates polynomials.',
      points: [{ label: 'Speed', text: 'Faster than by hand.' }],
      technologies: [
        { id: redis, name: 'Redis' },
        { id: typescript, name: 'TypeScript' },
      ],
      links: [{ label: 'Plans', url: 'https://engines.example.com/plans' }],
    },
  ]);
});

test('hidden Company work is absent from public responses, not from the Owner’s', async () => {
  await add();
  await add({ name: 'Analytical engine', hidden: true });

  const owner = await asOwner('get', '/company-work');

  expect(await publicNames()).toEqual(['Difference engine']);
  expect(owner.body).toEqual([
    { id: expect.any(Number), ...engine() },
    {
      id: expect.any(Number),
      ...engine({ name: 'Analytical engine', hidden: true }),
    },
  ]);
});

test('the Owner edits and reorders Company work and its points', async () => {
  const first = await add();
  const second = await add({ name: 'Analytical engine' });

  await asOwner('put', '/company-work/order', { ids: [second, first] });
  expect(await publicNames()).toEqual([
    'Analytical engine',
    'Difference engine',
  ]);

  const edited = await asOwner(
    'put',
    `/company-work/${second}`,
    engine({
      name: 'Loom',
      points: [
        { label: 'B', text: 'Second, now first.', hidden: false },
        { label: 'A', text: 'First, now second.', hidden: false },
      ],
      technologyIds: [typescript],
      links: [],
    })
  );

  expect(edited.status).toBe(200);
  expect((await publicWork())[0]).toMatchObject({
    name: 'Loom',
    points: [{ label: 'B' }, { label: 'A' }],
    technologies: [{ name: 'TypeScript' }],
    links: [],
  });
});

test('deleted Company work is gone, and a deleted Role takes its own along', async () => {
  const id = await add();
  await add({ name: 'Analytical engine' });

  const response = await asOwner('delete', `/company-work/${id}`);
  expect(response.status).toBe(200);
  expect(await publicNames()).toEqual(['Analytical engine']);

  await asOwner('delete', `/roles/${roleId}`);
  expect((await asOwner('get', '/company-work')).body).toEqual([]);
});

test.each([
  [{ name: ' ' }, 'name'],
  [{ summary: '' }, 'summary'],
  [{ points: [{ label: '', text: 'x', hidden: false }] }, 'points.0.label'],
  [{ links: [{ label: 'Bad', url: 'javascript:alert(1)' }] }, 'links.0.url'],
  [{ technologyIds: [999_999] }, 'technologyIds'],
  [{ roleId: 999_999 }, 'roleId'],
])('a wrong field is named: %o', async (changes, field) => {
  const id = await add();

  for (const response of [
    await asOwner('post', '/company-work', engine(changes)),
    await asOwner('put', `/company-work/${id}`, engine(changes)),
  ]) {
    expect(response.status).toBe(400);
    expect(Object.keys(response.body.fields)).toEqual([field]);
  }
  expect((await asOwner('get', '/company-work')).body).toHaveLength(1);
});

test('unknown Company work and a stale order are refused', async () => {
  await add();

  expect((await asOwner('put', '/company-work/999999', engine())).status).toBe(
    404
  );
  expect((await asOwner('delete', '/company-work/x')).status).toBe(404);
  expect(
    (await asOwner('put', '/company-work/order', { ids: [] })).status
  ).toBe(400);
});

test.each([
  ['get', '/company-work'],
  ['post', '/company-work'],
  ['put', '/company-work/order'],
  ['put', '/company-work/1'],
  ['delete', '/company-work/1'],
] as const)('only the Owner may %s %s', async (method, path) => {
  const anonymous = await request(app)
    [method](`/owner${path}`)
    .set('Origin', portalUrl);
  const stranger = await asOwner(method, path, {}, '2002');

  expect(anonymous.status).toBe(401);
  expect(stranger.status).toBe(403);
});

test('a technology listed on Company work cannot be deleted', async () => {
  await add();

  const listed = await asOwner('get', '/technologies');
  expect(listed.body).toMatchObject([
    { name: 'Redis', usedIn: ['Difference engine'] },
    { name: 'TypeScript', usedIn: ['Difference engine'] },
  ]);
  const refused = await asOwner('delete', `/technologies/${redis}`);
  expect(refused.status).toBe(409);
  expect(refused.body.error).toContain('Difference engine');
});

test('visitors read a renamed technology on Company work', async () => {
  await add();

  await asOwner('put', `/technologies/${redis}`, { name: 'Valkey' });

  expect(await publicWork()).toMatchObject({
    0: { technologies: [{ name: 'Valkey' }, { name: 'TypeScript' }] },
  });
});
