import request from 'supertest';
import { afterAll, beforeEach, expect, inject, test } from 'vitest';
import { createApp } from '../src/app';
import { createDb } from '../src/shared/db';
import { authConfig } from './config';
import { seed } from '../src/seed';

const db = createDb(inject('databaseUrl'));
const app = createApp(db, authConfig);

beforeEach(async () => {
  await db.profile.deleteMany();
});
afterAll(() => db.$disconnect());

test("loads today's Profile into an empty database", async () => {
  await seed(db);

  const response = await request(app).get('/profile');

  expect(response.body).toMatchObject({
    name: 'Kosal Vathanak',
    headline: 'Full-Stack Developer',
    location: 'Phnom Penh, Cambodia',
    pageTitle: 'Kosal Vathanak | Full-Stack Developer',
  });
});

test('keeps a Profile that is already there', async () => {
  await seed(db);
  await db.profile.update({ where: { id: 1 }, data: { headline: 'Edited' } });

  await seed(db);

  const response = await request(app).get('/profile');
  expect(response.body.headline).toBe('Edited');
});
