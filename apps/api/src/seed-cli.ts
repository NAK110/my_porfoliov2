import { createDb } from './shared/db';
import { r2Env, requireEnv } from './shared/env';
import { createR2Storage } from './shared/storage';
import { seed } from './seed';

const db = createDb(requireEnv('DATABASE_URL'));
await seed(db, createR2Storage(r2Env()));
await db.$disconnect();
