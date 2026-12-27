import request from 'supertest';
import { afterAll, beforeAll, expect, inject, test } from 'vitest';
import { createApp } from '../src/app';
import { seed } from '../src/seed';
import { createDb } from '../src/shared/db';
import { appConfig, ownerGithubId, portalUrl } from './config';
import { fakeStorage, filesUrl } from './storage';
import { testSignIn, testSignInCookies } from './test-sign-in';

const db = createDb(inject('databaseUrl'));
const app = createApp(db, { ...appConfig, plugins: [testSignIn()] });

async function clear() {
  await db.companyWork.deleteMany();
  await db.profile.deleteMany();
  await db.contactLink.deleteMany();
  await db.skillGroup.deleteMany();
  await db.technology.deleteMany();
  await db.role.deleteMany();
  await db.education.deleteMany();
  await db.achievement.deleteMany();
  await db.personalProject.deleteMany();
  await db.section.updateMany({ data: { hidden: false } });
}

async function exportAs(githubId = ownerGithubId) {
  const cookie = await testSignInCookies(app, githubId);
  return request(app).get('/owner/export').set('Cookie', cookie);
}

// * Every kind of Entry is hidden, and so is one point, link, technology of a group and Section.
beforeAll(async () => {
  await clear();
  await seed(db, fakeStorage());
  const hidden = { data: { hidden: true } };
  await db.contactLink.updateMany(hidden);
  await db.role.updateMany(hidden);
  await db.companyWork.updateMany(hidden);
  await db.personalProject.updateMany(hidden);
  await db.personalProjectLink.updateMany(hidden);
  await db.skillGroup.updateMany(hidden);
  await db.skillGroupTechnology.updateMany(hidden);
  await db.education.updateMany(hidden);
  await db.achievement.updateMany(hidden);
  await db.section.update({ where: { key: 'skills' }, ...hidden });
});

// * Other files read the same tables and expect them without these Entries.
afterAll(async () => {
  await clear();
  await db.$disconnect();
});

test('the Owner downloads all content as one JSON file, hidden Entries included', async () => {
  const response = await exportAs();

  expect(response.status).toBe(200);
  expect(response.headers['content-type']).toContain('application/json');
  expect(response.headers['content-disposition']).toBe(
    'attachment; filename=portfolio-content.json'
  );
  expect(response.body).toMatchObject({
    profile: { name: 'Kosal Vathanak', email: 'vathanak110@gmail.com' },
    contactLinks: [
      { label: 'GitHub', hidden: true },
      { label: 'LinkedIn', hidden: true },
      { label: 'Telegram', hidden: true },
    ],
    roles: [
      { organisation: 'Delightech', hidden: true },
      { organisation: 'Bambii Coffee', hidden: true },
      { organisation: 'SmartBox Cambodia', hidden: true },
    ],
  });
  const {
    companyWork,
    personalProjects,
    skillGroups,
    education,
    achievements,
    sections,
  } = response.body;
  expect(companyWork[0]).toMatchObject({
    name: 'Technical leadership',
    hidden: true,
    points: [{ label: 'Team' }, {}, {}, {}],
  });
  expect(personalProjects[0]).toMatchObject({
    name: 'Doomsday Countdown',
    hidden: true,
    links: [{ label: 'Live', hidden: true }, { label: 'Code' }],
  });
  expect(skillGroups[0]).toMatchObject({ name: 'Frontend', hidden: true });
  expect(skillGroups[0].technologies[0].hidden).toBe(true);
  expect(education[0]).toMatchObject({
    institution: 'Paragon International University',
    hidden: true,
  });
  expect(achievements[0]).toMatchObject({ date: '2024', hidden: true });
  expect(sections).toContainEqual({ key: 'skills', hidden: true });
});

test('the export holds the address of every file', async () => {
  const { profile, roles, technologies } = (await exportAs()).body;
  const under = (folder: string) =>
    expect.stringMatching(`^${filesUrl}/${folder}/`);

  expect(profile).toMatchObject({
    portrait: under('portrait'),
    resume: under('resume'),
  });
  expect(roles[0].logo).toEqual(under('role'));
  expect(technologies).toContainEqual({
    id: expect.any(Number),
    name: 'AWS',
    simpleIcon: null,
    iconUrl: under('technology'),
  });
});

test('the technology names that skill groups and Company work point to are listed', async () => {
  const { technologies, skillGroups, companyWork } = (await exportAs()).body;
  const nameOf = (id: number) =>
    technologies.find((technology: { id: number }) => technology.id === id)
      ?.name;

  expect(nameOf(skillGroups[0].technologies[0].id)).toBe('React');
  expect(nameOf(companyWork[1].technologyIds[0])).toBe('TypeScript');
});

test('a visitor and another account cannot export', async () => {
  const visitor = await request(app)
    .get('/owner/export')
    .set('Origin', portalUrl);

  expect(visitor.status).toBe(401);
  expect((await exportAs('2002')).status).toBe(403);
});
