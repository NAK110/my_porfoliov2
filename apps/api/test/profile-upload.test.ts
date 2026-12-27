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

// * The leading bytes are what identifies each type.
const png = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64'
);
const pdf = Buffer.from('%PDF-1.7\n1 0 obj\n<<>>\nendobj\n%%EOF\n');
const svg = Buffer.from(
  '<?xml version="1.0"?><svg xmlns="http://www.w3.org/2000/svg"><script/></svg>'
);

let storage: ReturnType<typeof fakeStorage>;
let app: ReturnType<typeof createApp>;

beforeEach(async () => {
  vi.stubGlobal('fetch', async () => Response.json({ revalidated: true }));
  storage = fakeStorage();
  app = createApp(db, { ...appConfig, storage, plugins: [testSignIn()] });
  await db.profile.deleteMany();
  await db.profile.create({ data: stored });
});
afterEach(() => vi.unstubAllGlobals());
afterAll(() => db.$disconnect());

async function upload(
  field: 'portrait' | 'resume',
  file: Buffer,
  name: string,
  githubId = ownerGithubId
) {
  const cookie = await testSignInCookies(app, githubId);
  return request(app)
    .put(`/owner/profile/${field}`)
    .set('Origin', portalUrl)
    .set('Cookie', cookie)
    .attach('file', file, name);
}

async function publicProfile() {
  return (await request(app).get('/profile')).body;
}

test.each([
  ['portrait', png, 'me.png', 'png', 'image/png'],
  ['resume', pdf, 'cv.pdf', 'pdf', 'application/pdf'],
] as const)(
  'the Owner replaces the %s and visitors read its new address',
  async (field, file, name, extension, contentType) => {
    const response = await upload(field, file, name);

    expect(response.status).toBe(200);
    expect(response.body.refreshed).toBe(true);
    expect(storage.stored).toEqual([
      { key: expect.any(String), body: file, contentType },
    ]);
    const { key } = storage.stored[0]!;
    expect(key).toMatch(new RegExp(`^${field}/[0-9a-f-]+\\.${extension}$`));
    expect(await publicProfile()).toEqual({
      ...stored,
      [field]: `${filesUrl}/${key}`,
    });
  }
);

test('each upload gets a new address', async () => {
  await upload('resume', pdf, 'cv.pdf');
  await upload('resume', pdf, 'cv.pdf');

  const [first, second] = storage.stored;
  expect(second!.key).not.toBe(first!.key);
});

test.each([
  ['portrait', pdf, 'photo.png'],
  ['portrait', svg, 'photo.svg'],
  ['portrait', Buffer.from('plain text'), 'photo.jpg'],
  ['resume', png, 'cv.pdf'],
] as const)(
  'a %s is checked by its content, not its name',
  async (field, file, name) => {
    const response = await upload(field, file, name);

    expect(response.status).toBe(400);
    expect(response.body.fields.file).toEqual(expect.any(String));
    expect(storage.stored).toEqual([]);
    expect(await publicProfile()).toEqual(stored);
  }
);

test('a file over 4 MB is refused', async () => {
  const large = Buffer.concat([pdf, Buffer.alloc(4 * 1024 * 1024)]);

  const response = await upload('resume', large, 'cv.pdf');

  expect(response.status).toBe(413);
  expect(response.body.fields.file).toContain('4 MB');
  expect(storage.stored).toEqual([]);
});

test('a request without a file is refused', async () => {
  const cookie = await testSignInCookies(app, ownerGithubId);

  const response = await request(app)
    .put('/owner/profile/resume')
    .set('Origin', portalUrl)
    .set('Cookie', cookie);

  expect(response.status).toBe(400);
});

test('another account cannot upload', async () => {
  const response = await upload('resume', pdf, 'cv.pdf', '2002');

  expect(response.status).toBe(403);
  expect(storage.stored).toEqual([]);
});

test('a form that cannot be read is refused', async () => {
  const cookie = await testSignInCookies(app, ownerGithubId);

  const response = await request(app)
    .put('/owner/profile/resume')
    .set('Origin', portalUrl)
    .set('Cookie', cookie)
    .set('Content-Type', 'multipart/form-data; boundary=x')
    .send('--x\r\nContent-Disposition: form-data; name="file"\r\n');

  expect(response.status).toBe(400);
});
