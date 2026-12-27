import { Router } from 'express';
import type { Db } from '../../shared/db';
import type { RefreshSite } from '../../shared/refresh-site';
import type { FileStorage } from '../../shared/storage';
import { skillGroupOwnerRoutes } from './skill-groups.routes';
import {
  technologyOwnerRoutes,
  type TechnologyUsage,
} from './technologies.routes';

export { listSkillGroups, skillRoutes } from './skill-groups.routes';
export {
  ensureTechnologies,
  findTechnologies,
  listTechnologies,
} from './technologies';

// ! Mount only on the Owner router, which checks the session first.
export function skillOwnerRoutes(
  db: Db,
  refreshSite: RefreshSite,
  storage: FileStorage,
  usedElsewhere: TechnologyUsage
) {
  return Router().use(
    technologyOwnerRoutes(db, refreshSite, storage, usedElsewhere),
    skillGroupOwnerRoutes(db, refreshSite)
  );
}
export { seedSkills } from './skills.seed';
