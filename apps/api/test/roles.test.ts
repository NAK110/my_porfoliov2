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
  await db.role.deleteMany();
});
afterEach(() => vi.unstubAllGlobals());
afterAll(() => db.$disconnect());

const engineer = {
  organisation: 'Analytical Engines',
  title: 'Engineer',
  startMonth: '2024-03',
  endMonth: '',
  url: 'https://engines.example.com',
  summary: 'Built the engine.',
  hidden: false,
};
const intern = {
  organisation: 'Difference Works',
  title: 'Intern',
  startMonth: '2022-01',
  endMonth: '2023-12',
  url: '',
  summary: '',
  hidden: false,
};

// * The leading bytes are what identifies each type.
const png = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64'
);

async function asOwner(
  method: 'get' | 'post' | 'put' | 'delete',
  path: string,
  body?: object,
  githubId = ownerGithubId
) {
  const cookie = await testSignInCookies(app, githubId);
  return request(app)
    [method](`/owner/roles${path}`)
    .set('Origin', portalUrl)
    .set('Cookie', cookie)
    .send(body);
}

async function uploadLogo(id: number, file: Buffer, name = 'logo.png') {
  const cookie = await testSignInCookies(app, ownerGithubId);
  return request(app)
    .put(`/owner/roles/${id}/logo`)
    .set('Origin', portalUrl)
    .set('Cookie', cookie)
    .attach('file', file, name);
}

async function add(role: typeof engineer): Promise<number> {
  const response = await asOwner('post', '', role);
  return response.body.roles.at(-1).id;
}

async function publicRoles() {
  return (await request(app).get('/roles')).body;
}

async function publicOrganisations() {
  return (await publicRoles()).map(
    (role: { organisation: string }) => role.organisation
  );
}

test('the Owner adds Roles and visitors read them in the order added', async () => {
  await add(engineer);
  const response = await asOwner('post', '', intern);

  expect(response.status).toBe(201);
  expect(response.body.refreshed).toBe(true);
  expect(await publicRoles()).toEqual([
    {
      id: expect.any(Number),
      organisation: 'Analytical Engines',
      title: 'Engineer',
      startMonth: '2024-03',
      endMonth: null,
      url: 'https://engines.example.com',
      logo: null,
      summary: 'Built the engine.',
      companyWork: [],
    },
    {
      id: expect.any(Number),
      organisation: 'Difference Works',
      title: 'Intern',
      startMonth: '2022-01',
      endMonth: '2023-12',
      url: null,
      logo: null,
      summary: '',
      companyWork: [],
    },
  ]);
});

test('a hidden Role is absent from public responses, not from the Owner’s', async () => {
  await add(engineer);
  await add({ ...intern, hidden: true });

  const owner = await asOwner('get', '');

  expect(await publicOrganisations()).toEqual(['Analytical Engines']);
  expect(owner.body).toMatchObject([
    { organisation: 'Analytical Engines', hidden: false },
    { organisation: 'Difference Works', hidden: true },
  ]);
});

test('the Owner edits and hides a Role', async () => {
  const id = await add(engineer);

  await asOwner('put', `/${id}`, { ...engineer, endMonth: '2025-01' });
  expect(await publicRoles()).toMatchObject([{ endMonth: '2025-01' }]);

  await asOwner('put', `/${id}`, { ...engineer, hidden: true });
  expect(await publicRoles()).toEqual([]);
});

test('the Owner reorders Roles', async () => {
  const first = await add(engineer);
  const second = await add(intern);

  const response = await asOwner('put', '/order', { ids: [second, first] });

  expect(response.status).toBe(200);
  expect(await publicOrganisations()).toEqual([
    'Difference Works',
    'Analytical Engines',
  ]);
});

test('an order that leaves a Role out is refused', async () => {
  const first = await add(engineer);
  await add(intern);

  const response = await asOwner('put', '/order', { ids: [first] });

  expect(response.status).toBe(400);
});

test('the Owner deletes a Role, and a later one goes to the end', async () => {
  const first = await add(engineer);
  await add(intern);

  await asOwner('delete', `/${first}`);
  await add(engineer);

  expect(await publicOrganisations()).toEqual([
    'Difference Works',
    'Analytical Engines',
  ]);
});

test.each([
  ['organisation', '  '],
  ['title', ''],
  ['startMonth', ''],
  ['startMonth', '2024-13'],
  ['endMonth', 'March 2025'],
  ['endMonth', '2024-02'],
  ['url', 'javascript:alert(1)'],
  ['hidden', 'yes'],
])('a rejected Role names %s as the wrong field', async (field, value) => {
  const response = await asOwner('post', '', { ...engineer, [field]: value });

  expect(response.status).toBe(400);
  expect(Object.keys(response.body.fields)).toEqual([field]);
  expect(await publicRoles()).toEqual([]);
});

test('the Owner gives a Role a logo, keeps it through an edit, and removes it', async () => {
  const id = await add(engineer);

  const response = await uploadLogo(id, png);

  expect(response.status).toBe(200);
  const [{ key, contentType }] = storage.stored as [
    (typeof storage.stored)[number],
  ];
  expect(key).toMatch(/^role\/[0-9a-f-]+\.png$/);
  expect(contentType).toBe('image/png');
  await asOwner('put', `/${id}`, engineer);
  expect(await publicRoles()).toMatchObject([{ logo: `${filesUrl}/${key}` }]);

  await asOwner('delete', `/${id}/logo`);
  expect(await publicRoles()).toMatchObject([{ logo: null }]);
});

test('a logo is checked by its content, not its name', async () => {
  const id = await add(engineer);
  const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>');

  const response = await uploadLogo(id, svg);

  expect(response.status).toBe(400);
  expect(response.body.fields.file).toEqual(expect.any(String));
  expect(storage.stored).toEqual([]);
});

test('every change asks the site to refresh the Roles', async () => {
  const id = await add(engineer);
  await asOwner('put', `/${id}`, intern);
  await uploadLogo(id, png);
  await asOwner('delete', `/${id}/logo`);
  await asOwner('put', '/order', { ids: [id] });
  await asOwner('delete', `/${id}`);

  expect(refreshedTags).toEqual(Array(6).fill('roles'));
});

test.each(['999999', 'abc'])('there is no Role %s', async id => {
  expect((await asOwner('put', `/${id}`, engineer)).status).toBe(404);
  expect((await asOwner('delete', `/${id}`)).status).toBe(404);
  expect((await asOwner('delete', `/${id}/logo`)).status).toBe(404);
  expect((await uploadLogo(Number(id), png)).status).toBe(404);
  expect(storage.stored).toEqual([]);
});

test.each([
  ['get', ''],
  ['post', ''],
  ['put', '/order'],
  ['put', '/1'],
  ['delete', '/1'],
  ['put', '/1/logo'],
  ['delete', '/1/logo'],
] as const)(
  'a visitor and another account cannot %s %s',
  async (method, path) => {
    const visitor = await request(app)
      [method](`/owner/roles${path}`)
      .set('Origin', portalUrl)
      .send(engineer);
    const other = await asOwner(method, path, engineer, '2002');

    expect(visitor.status).toBe(401);
    expect(other.status).toBe(403);
    expect(await publicRoles()).toEqual([]);
  }
);
