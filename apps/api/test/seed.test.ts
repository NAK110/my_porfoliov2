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
  await db.companyWork.deleteMany();
  await db.profile.deleteMany();
  await db.skillGroup.deleteMany();
  await db.technology.deleteMany();
  await db.role.deleteMany();
  await db.education.deleteMany();
  await db.achievement.deleteMany();
  await db.personalProject.deleteMany();
  await db.contactLink.deleteMany();
});
// * Other files clear the technologies, which tagged Company work would prevent.
afterAll(async () => {
  await db.companyWork.deleteMany();
  await db.$disconnect();
});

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
  const uploaded = storage.stored.filter(file =>
    /^(portrait|resume)\//.test(file.key)
  );
  expect(uploaded.map(file => file.body)).toEqual(files);
  expect([body.portrait, body.resume]).toEqual(
    uploaded.map(file => `${filesUrl}/${file.key}`)
  );
});

test('does not restore a list that the Owner has emptied', async () => {
  await seed(db, fakeStorage());
  await db.achievement.deleteMany();
  await db.contactLink.deleteMany();
  const storage = fakeStorage();

  await seed(db, storage);

  expect((await request(app).get('/achievements')).body).toEqual([]);
  expect((await request(app).get('/contact-links')).body).toEqual([]);
  expect(storage.stored).toEqual([]);
});

test('a seed that fails part way stores nothing, so the next one is whole', async () => {
  const storage = fakeStorage();

  await expect(
    seed(db, {
      put: async (key, body, contentType) => {
        if (key.startsWith('role/')) throw new Error('Storage is down');
        return storage.put(key, body, contentType);
      },
    })
  ).rejects.toThrow('Storage is down');
  expect((await request(app).get('/profile')).status).toBe(404);

  await seed(db, fakeStorage());

  expect((await request(app).get('/roles')).body).toHaveLength(3);
});

test('loads the current contact links, and keeps them as they are', async () => {
  await seed(db, fakeStorage());
  await db.contactLink.deleteMany({ where: { label: 'Telegram' } });

  await seed(db, fakeStorage());

  const { body } = await request(app).get('/contact-links');
  expect(body).toMatchObject([
    { label: 'GitHub', url: 'https://github.com/NAK110' },
    { label: 'LinkedIn' },
  ]);
});

test("loads today's skills with their icons", async () => {
  const storage = fakeStorage();

  await seed(db, storage);

  const { body } = await request(app).get('/skills');
  expect(body.map((group: { name: string }) => group.name)).toEqual([
    'Frontend',
    'Backend',
    'Operations',
    'Mobile',
    'Hardware and games',
  ]);
  const operations = body[2].technologies;
  expect(
    operations.map((technology: { name: string }) => technology.name)
  ).toEqual([
    'AWS',
    'DigitalOcean',
    'Docker',
    'Prometheus',
    'Grafana',
    'Elasticsearch',
  ]);
  const logo = storage.stored.find(file => file.key.startsWith('technology/'))!;
  expect(operations[0].icon).toEqual({ url: `${filesUrl}/${logo.key}` });
  expect(logo.contentType).toBe('image/png');
  const technologies = body.flatMap(
    (group: { technologies: { icon: { path?: string } }[] }) =>
      group.technologies
  );
  expect(technologies).toHaveLength(24);
  expect(
    technologies.filter((technology: { icon: { path?: string } }) =>
      Boolean(technology.icon.path)
    )
  ).toHaveLength(23);
});

test('keeps skills that are already there', async () => {
  await seed(db, fakeStorage());
  await db.skillGroup.deleteMany({ where: { name: 'Mobile' } });
  const storage = fakeStorage();

  await seed(db, storage);

  const { body } = await request(app).get('/skills');
  expect(body).toHaveLength(4);
  expect(storage.stored).toEqual([]);
});

test("loads today's Roles with their logos", async () => {
  const storage = fakeStorage();

  await seed(db, storage);

  const { body } = await request(app).get('/roles');
  expect(body).toMatchObject([
    {
      organisation: 'Delightech',
      title: 'Full-Stack Developer',
      startMonth: '2025-09',
      endMonth: null,
    },
    {
      organisation: 'Bambii Coffee',
      startMonth: '2025-03',
      endMonth: '2026-05',
    },
    {
      organisation: 'SmartBox Cambodia',
      startMonth: '2023-11',
      endMonth: '2026-07',
    },
  ]);
  const logos = storage.stored.filter(file => file.key.startsWith('role/'));
  expect(body.map((role: { logo: string }) => role.logo)).toEqual(
    logos.map(file => `${filesUrl}/${file.key}`)
  );
});

test('keeps Roles that are already there', async () => {
  await seed(db, fakeStorage());
  await db.role.deleteMany({ where: { organisation: 'Bambii Coffee' } });
  const storage = fakeStorage();

  await seed(db, storage);

  const { body } = await request(app).get('/roles');
  expect(body).toHaveLength(2);
  expect(storage.stored).toEqual([]);
});

test("loads today's Personal projects with their links", async () => {
  await seed(db, fakeStorage());

  const { body } = await request(app).get('/personal-projects');

  expect(body.map((project: { name: string }) => project.name)).toEqual([
    'Doomsday Countdown',
    'E-invitation',
    'Luxora',
    'CorpseHoarder',
    'NAK Scrum',
  ]);
  expect(body[3].links).toEqual([
    { label: 'Play', url: 'https://nak110.itch.io/corpse-hoarder' },
    { label: 'Code', url: 'https://github.com/NAK110/CorpseHoarder' },
    { label: 'Video', url: 'https://www.youtube.com/watch?v=I3YNO2YVRb0' },
  ]);
});

test('keeps the Personal projects that are already there', async () => {
  await db.personalProject.create({
    data: { name: 'Mine', summary: 'Mine.', position: 0 },
  });

  await seed(db, fakeStorage());

  const { body } = await request(app).get('/personal-projects');
  expect(body).toMatchObject([{ name: 'Mine' }]);
});

test("loads today's Company work under the current employer", async () => {
  await seed(db, fakeStorage());

  const { body } = await request(app).get('/roles');
  const [employer, ...others] = body;
  expect(employer.organisation).toBe('Delightech');
  expect(
    employer.companyWork.map((work: { name: string }) => work.name)
  ).toEqual([
    'Technical leadership',
    'Loan origination system',
    'Company websites and CMS',
    'Company monitoring',
  ]);
  expect(
    employer.companyWork[3].technologies.map(
      (technology: { name: string }) => technology.name
    )
  ).toEqual([
    'Prometheus',
    'Grafana',
    'Elasticsearch',
    'Kibana',
    'Uptime Kuma',
  ]);
  expect(
    others.flatMap((role: { companyWork: [] }) => role.companyWork)
  ).toEqual([]);
  // * A technology added for Company work does not join a skill group.
  const skills = await request(app).get('/skills');
  expect(JSON.stringify(skills.body)).not.toContain('BullMQ');
});

test('keeps Company work that is already there', async () => {
  await seed(db, fakeStorage());
  await db.companyWork.deleteMany({ where: { name: 'Company monitoring' } });
  const storage = fakeStorage();

  await seed(db, storage);

  const { body } = await request(app).get('/roles');
  expect(body[0].companyWork).toHaveLength(3);
  expect(storage.stored).toEqual([]);
});

test("loads today's Education and Achievements", async () => {
  await seed(db, fakeStorage());

  const education = await request(app).get('/education');
  const achievements = await request(app).get('/achievements');

  expect(education.body).toMatchObject([
    {
      title: 'BSc in Computer Science',
      startDate: '2022-01',
      endDate: '2025-08',
    },
    {
      institution: 'Australian Centre of Education',
      startDate: '2018',
      endDate: '2021',
    },
  ]);
  expect(achievements.body).toMatchObject([
    {
      title: 'Seed funding, 5th Bandos Digital Startup Competition',
      date: '2024',
    },
  ]);
});

test('keeps Education and Achievements that are already there', async () => {
  await seed(db, fakeStorage());
  await db.education.deleteMany({ where: { startDate: '2018' } });
  await db.achievement.updateMany({ data: { title: 'Edited' } });

  await seed(db, fakeStorage());

  expect((await request(app).get('/education')).body).toHaveLength(1);
  expect((await request(app).get('/achievements')).body).toMatchObject([
    { title: 'Edited' },
  ]);
});
