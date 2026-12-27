import { seedProfile } from './modules/profile';
import type { Db } from './shared/db';

export async function seed(db: Db) {
  await seedProfile(db);
}
