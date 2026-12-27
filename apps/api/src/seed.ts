import { listAchievements, seedAchievements } from './modules/achievements';
import { listContactLinks, seedContactLinks } from './modules/contact-links';
import { listEducation, seedEducation } from './modules/education';
import {
  listPersonalProjects,
  seedPersonalProjects,
} from './modules/personal-projects';
import { readProfile, seedProfile } from './modules/profile';
import { listRoles, seedCompanyWork, seedRoles } from './modules/roles';
import {
  listSkillGroups,
  listTechnologies,
  seedSkills,
} from './modules/skills';
import type { Db, DbClient } from './shared/db';
import type { FileStorage } from './shared/storage';

// * Sections are left out: the migrations create them, so every database has them.
async function hasContent(db: DbClient) {
  if (await readProfile(db)) return true;
  for (const list of [
    listContactLinks,
    listTechnologies,
    listSkillGroups,
    listRoles,
    listPersonalProjects,
    listEducation,
    listAchievements,
  ]) {
    if ((await list(db)).length > 0) return true;
  }
  return false;
}

// * A database with content is left alone, so an emptied list is never filled again.
// ! One transaction: a seed that fails part way must leave no content, or the next run would skip.
export async function seed(db: Db, storage: FileStorage) {
  await db.$transaction(
    async client => {
      if (await hasContent(client)) return;
      await seedProfile(client, storage);
      await seedContactLinks(client);
      await seedSkills(client, storage);
      await seedRoles(client, storage);
      await seedCompanyWork(client, storage);
      await seedPersonalProjects(client);
      await seedEducation(client);
      await seedAchievements(client);
    },
    // * The files are uploaded inside it, which takes longer than the 5 second default.
    { timeout: 120_000 }
  );
}
