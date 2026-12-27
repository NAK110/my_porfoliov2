import { readFile } from 'node:fs/promises';
import request from 'supertest';
import { afterAll, beforeEach, expect, inject, test } from 'vitest';
import { createApp } from '../src/app';
import { createDb } from '../src/shared/db';
import { appConfig } from './config';
import { fakeStorage, filesUrl } from './storage';
import { seed } from '../src/seed';

const db = createDb(inject('databaseUrl'));
const app = createApp(db, appConfig);

beforeEach(async () => {
  await db.profile.deleteMany();
});
afterAll(() => db.$disconnect());

test("loads today's Profile into an empty database", async () => {
  await seed(db, fakeStorage());

  const response = await request(app).get('/profile');

  expect(response.body).toMatchObject({
    name: 'Kosal Vathanak',
    headline: 'Full-Stack Developer',
    location: 'Phnom Penh, Cambodia',
    pageTitle: 'Kosal Vathanak | Full-Stack Developer',
  });
});

test('keeps a Profile that is already there', async () => {
  await seed(db, fakeStorage());
  await db.profile.update({ where: { id: 1 }, data: { headline: 'Edited' } });

  await seed(db, fakeStorage());

  const response = await request(app).get('/profile');
  expect(response.body.headline).toBe('Edited');
});

test("uploads today's portrait and résumé", async () => {
  const storage = fakeStorage();

  await seed(db, storage);

  const { body } = await request(app).get('/profile');
  const files = await Promise.all(
    ['portrait.jpg', 'resume.pdf'].map(name =>
      readFile(new URL(`../seed-assets/${name}`, import.meta.url))
    )
  );
  expect(storage.stored.map(file => file.body)).toEqual(files);
  expect([body.portrait, body.resume]).toEqual(
    storage.stored.map(file => `${filesUrl}/${file.key}`)
  );
});

test('uploads the files for a Profile that still points at the old ones', async () => {
  await seed(db, fakeStorage());
  await db.profile.update({
    where: { id: 1 },
    data: {
      headline: 'Edited',
      portrait: '/portrait.jpg',
      resume: '/resume.pdf',
    },
  });
  const storage = fakeStorage();

  await seed(db, storage);

  const { body } = await request(app).get('/profile');
  expect(storage.stored).toHaveLength(2);
  expect(body.headline).toBe('Edited');
  expect(body.portrait).toContain(filesUrl);
  expect(body.resume).toContain(filesUrl);
});

test('uploads nothing when the files are already stored', async () => {
  await seed(db, fakeStorage());
  const storage = fakeStorage();

  await seed(db, storage);

  expect(storage.stored).toEqual([]);
});

test('loads the current contact links, and keeps them as they are', async () => {
  await db.contactLink.deleteMany();
  await seed(db, fakeStorage());
  await db.contactLink.deleteMany({ where: { label: 'Telegram' } });

  await seed(db, fakeStorage());

  const { body } = await request(app).get('/contact-links');
  expect(body).toMatchObject([
    { label: 'GitHub', url: 'https://github.com/NAK110' },
    { label: 'LinkedIn' },
  ]);
});
