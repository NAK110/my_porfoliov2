import { createDb } from './shared/db';
import { requireEnv } from './shared/env';
import { seed } from './seed';

const db = createDb(requireEnv('DATABASE_URL'));
await seed(db);
await db.$disconnect();
