import { seedAchievements } from './modules/achievements';
import { seedContactLinks } from './modules/contact-links';
import { seedEducation } from './modules/education';
import { seedPersonalProjects } from './modules/personal-projects';
import { seedProfile } from './modules/profile';
import { seedCompanyWork, seedRoles } from './modules/roles';
import { seedSkills } from './modules/skills';
import type { Db } from './shared/db';
import type { FileStorage } from './shared/storage';

export async function seed(db: Db, storage: FileStorage) {
  await seedProfile(db, storage);
  await seedContactLinks(db);
  await seedSkills(db, storage);
  await seedRoles(db, storage);
  await seedCompanyWork(db, storage);
  await seedPersonalProjects(db);
  await seedEducation(db);
  await seedAchievements(db);
}
