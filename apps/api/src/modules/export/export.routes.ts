import { exportSchema } from '@portfolio/contracts';
import { Router } from 'express';
import type { Db } from '../../shared/db';
import { listAchievements } from '../achievements';
import { listContactLinks } from '../contact-links';
import { listEducation } from '../education';
import { listPersonalProjects } from '../personal-projects';
import { readProfile } from '../profile';
import { listCompanyWork, listRoles } from '../roles';
import { listSections } from '../sections';
import { listSkillGroups, listTechnologies } from '../skills';

// ! Mount only on the Owner router, which checks the session first.
export function exportOwnerRoutes(db: Db) {
  const router = Router();

  router.get('/export', async (_request, response) => {
    const content = exportSchema.parse({
      profile: await readProfile(db),
      contactLinks: await listContactLinks(db),
      sections: await listSections(db),
      roles: await listRoles(db),
      companyWork: await listCompanyWork(db),
      personalProjects: await listPersonalProjects(db),
      technologies: await listTechnologies(db),
      skillGroups: await listSkillGroups(db),
      education: await listEducation(db),
      achievements: await listAchievements(db),
    });
    response.attachment('portfolio-content.json').json(content);
  });

  return router;
}
