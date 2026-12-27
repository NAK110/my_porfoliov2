import express from 'express';
import type { TestProject } from 'vitest/node';
import { createApp } from '../src/app';
import { seed } from '../src/seed';
import { createDb } from '../src/shared/db';
import type { FileStorage } from '../src/shared/storage';
import { requireEnv } from '../src/shared/env';
import { appConfig } from './config';
import startPostgres from './postgres';
import { testSignIn } from './test-sign-in';

// * The API that the browser test runs against: a fresh seeded database and the test sign-in.
let databaseUrl = '';
await startPostgres({
  provide: (_key: string, value: string) => {
    databaseUrl = value;
  },
} as unknown as TestProject);
const db = createDb(databaseUrl);
const port = Number(requireEnv('PORT'));

// * Stands in for R2: keeps uploads in memory and serves them back.
const files = new Map<string, { body: Buffer; contentType: string }>();
const storage: FileStorage = {
  async put(key, body, contentType) {
    files.set(key, { body, contentType });
    return `http://localhost:${port}/files/${key}`;
  },
};
await seed(db, storage);

const api = createApp(db, {
  ...appConfig,
  storage,
  apiUrl: `http://localhost:${port}`,
  portalUrl: requireEnv('PORTAL_URL'),
  siteUrl: requireEnv('SITE_URL'),
  revalidateSecret: requireEnv('REVALIDATE_SECRET'),
  plugins: [testSignIn()],
});

const server = express();
server.get('/files/*key', (request, response, next) => {
  const file = files.get([request.params.key].flat().join('/'));
  if (!file) {
    next();
    return;
  }
  response.type(file.contentType).send(file.body);
});
server.use(api);
server.listen(port);
