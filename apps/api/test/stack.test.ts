import request from 'supertest';
import { afterAll, expect, inject, test } from 'vitest';
import { createApp } from '../src/app';
import { createDb } from '../src/shared/db';
import { appConfig, ownerGithubId, portalUrl } from './config';
import { testSignIn, testSignInCookies } from './test-sign-in';

const db = createDb(inject('databaseUrl'));
const app = createApp(db, { ...appConfig, plugins: [testSignIn()] });
afterAll(() => db.$disconnect());

test('a caller who sends too many requests is told to wait', async () => {
  const limited = createApp(db, { ...appConfig, requestsPerMinute: 2 });
  await request(limited).get('/sections');
  await request(limited).get('/sections');

  const response = await request(limited).get('/sections');

  expect(response.status).toBe(429);
  expect(response.body.error).toContain('Too many requests');
});

test('an unexpected failure answers 500 without its details', async () => {
  const unreachable = createDb('postgresql://nobody:x@127.0.0.1:1/none');

  const response = await request(createApp(unreachable, appConfig)).get(
    '/profile'
  );

  expect(response.status).toBe(500);
  expect(response.body).toEqual({ error: 'Something went wrong' });
});

test('the health check answers without the database', async () => {
  const unreachable = createDb('postgresql://nobody:x@127.0.0.1:1/none');

  const response = await request(createApp(unreachable, appConfig)).get(
    '/health'
  );

  expect(response.status).toBe(200);
  expect(response.body).toEqual({ status: 'ok' });
});

test('a body that is not JSON answers 400', async () => {
  const response = await request(app)
    .post('/owner/contact-links')
    .set('Origin', portalUrl)
    .set('Cookie', await testSignInCookies(app, ownerGithubId))
    .set('Content-Type', 'application/json')
    .send('{"label":');

  expect(response.status).toBe(400);
  expect(response.body).toEqual({ error: 'The request could not be read' });
});

const crud = (path: string) => [
  `get ${path}`,
  `post ${path}`,
  `put ${path}/order`,
  `put ${path}/{id}`,
  `delete ${path}/{id}`,
];

test('the OpenAPI document lists every endpoint', async () => {
  const { body } = await request(app).get('/openapi.json');

  const listed = Object.entries(body.paths).flatMap(([path, methods]) =>
    Object.keys(methods as object).map(method => `${method} ${path}`)
  );
  expect(listed.sort()).toEqual(
    [
      ...[
        'profile',
        'sections',
        'contact-links',
        'skills',
        'technology-strip',
        'roles',
        'current-role',
        'personal-projects',
        'education',
        'achievements',
      ].map(path => `get /${path}`),
      ...[
        'contact-links',
        'skill-groups',
        'roles',
        'company-work',
        'personal-projects',
        'education',
        'achievements',
        'technologies',
      ]
        .flatMap(path => crud(`/owner/${path}`))
        // * Technologies are listed by name, so they have no order of their own.
        .filter(operation => operation !== 'put /owner/technologies/order'),
      'get /health',
      'get /owner/me',
      'get /owner/export',
      'get /owner/simple-icons',
      'get /owner/sections',
      'put /owner/sections/order',
      'put /owner/sections/{key}',
      'put /owner/profile',
      'put /owner/profile/portrait',
      'put /owner/profile/resume',
      'put /owner/roles/{id}/logo',
      'delete /owner/roles/{id}/logo',
    ].sort()
  );
});

test('request bodies are described by the contracts', async () => {
  const { body } = await request(app).get('/openapi.json');

  const { schema } =
    body.paths['/owner/contact-links'].post.requestBody.content[
      'application/json'
    ];
  expect(schema.required.sort()).toEqual(['hidden', 'label', 'url']);
});

test('Swagger UI is served', async () => {
  const response = await request(app).get('/docs/');

  expect(response.status).toBe(200);
  expect(response.text).toContain('swagger-ui');
});
