import { seedContactLinks } from './modules/contact-links';
import { seedProfile } from './modules/profile';
import type { Db } from './shared/db';
import type { FileStorage } from './shared/storage';

export async function seed(db: Db, storage: FileStorage) {
  await seedProfile(db, storage);
  await seedContactLinks(db);
}
