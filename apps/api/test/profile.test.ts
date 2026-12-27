import request from 'supertest';
import { afterAll, beforeEach, expect, inject, test } from 'vitest';
import { createApp } from '../src/app';
import { createDb } from '../src/shared/db';
import { authConfig } from './config';

const db = createDb(inject('databaseUrl'));
const app = createApp(db, authConfig);

beforeEach(async () => {
  await db.profile.deleteMany();
});
afterAll(() => db.$disconnect());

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

test('a visitor reads the Profile', async () => {
  await db.profile.create({ data: stored });

  const response = await request(app).get('/profile');

  expect(response.status).toBe(200);
  expect(response.body).toEqual(stored);
});

test('answers 404 when there is no Profile yet', async () => {
  const response = await request(app).get('/profile');

  expect(response.status).toBe(404);
});
