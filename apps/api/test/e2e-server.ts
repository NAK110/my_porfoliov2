import type { TestProject } from 'vitest/node';
import { createApp } from '../src/app';
import { seed } from '../src/seed';
import { createDb } from '../src/shared/db';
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
await seed(db);

const port = Number(requireEnv('PORT'));
createApp(db, {
  ...appConfig,
  apiUrl: `http://localhost:${port}`,
  portalUrl: requireEnv('PORTAL_URL'),
  siteUrl: requireEnv('SITE_URL'),
  revalidateSecret: requireEnv('REVALIDATE_SECRET'),
  plugins: [testSignIn()],
}).listen(port);
