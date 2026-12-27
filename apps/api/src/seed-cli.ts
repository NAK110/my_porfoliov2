import { createDb } from './db';
import { requireEnv } from './env';
import { seed } from './seed';

const db = createDb(requireEnv('DATABASE_URL'));
await seed(db);
await db.$disconnect();
