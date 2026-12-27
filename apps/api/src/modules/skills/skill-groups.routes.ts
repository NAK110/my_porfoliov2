import {
  ownerSkillGroupsSchema,
  skillGroupEditSchema,
  skillsSchema,
  technologyStripSchema,
} from '@portfolio/contracts';
import { Router, type Response } from 'express';
import type { Db } from '../../shared/db';
import { fieldErrors } from '../../shared/field-errors';
import { inOrder, newOrder, staleOrder, toId } from '../../shared/ordered-list';
import type { RefreshSite } from '../../shared/refresh-site';
import { visibleSections } from '../sections';
import { iconOf } from './icons';

const byPosition = { position: 'asc' as const };

// * What visitors may read of the skill groups, whether or not the Skills Section is shown.
async function visibleGroups(db: Db) {
  const groups = await db.skillGroup.findMany({
    // * A group with nothing to show would be a heading beside a blank.
    where: { hidden: false, technologies: { some: { hidden: false } } },
    orderBy: inOrder,
    include: {
      technologies: {
        where: { hidden: false },
        orderBy: byPosition,
        include: { technology: true },
      },
    },
  });
  return skillsSchema.parse(
    groups.map(group => ({
      ...group,
      technologies: group.technologies.map(({ technology }) => ({
        ...technology,
        icon: iconOf(technology),
      })),
    }))
  );
}

export function skillRoutes(db: Db) {
  const router = Router();

  router.get('/skills', async (_request, response) => {
    const shown = (await visibleSections(db)).includes('skills');
    response.json(shown ? await visibleGroups(db) : []);
  });

  // * The strip is not a Section, so hiding Skills leaves it in place.
  router.get('/technology-strip', async (_request, response) => {
    const technologies = (await visibleGroups(db)).flatMap(
      group => group.technologies
    );
    // * A technology in two groups is listed once.
    response.json(
      technologyStripSchema.parse([
        ...new Map(technologies.map(tech => [tech.id, tech])).values(),
      ])
    );
  });

  return router;
}

export async function listSkillGroups(db: Db) {
  const groups = await db.skillGroup.findMany({
    orderBy: inOrder,
    include: { technologies: { orderBy: byPosition } },
  });
  return ownerSkillGroupsSchema.parse(
    groups.map(group => ({
      ...group,
      technologies: group.technologies.map(({ technologyId, hidden }) => ({
        id: technologyId,
        hidden,
      })),
    }))
  );
}

// ! Mount only on the Owner router, which checks the session first.
export function skillGroupOwnerRoutes(db: Db, refreshSite: RefreshSite) {
  const router = Router();

  const all = () => listSkillGroups(db);

  const changed = async (response: Response, status = 200) => {
    response.status(status).json({
      groups: await all(),
      refreshed: await refreshSite('skills'),
    });
  };

  const notFound = (response: Response) => {
    response.status(404).json({ error: 'No such skill group' });
  };

  // * Answers what to store, or nothing after telling the Owner what is wrong.
  async function readGroup(body: unknown, response: Response) {
    const refuse = (fields: Record<string, string>) => {
      response
        .status(400)
        .json({ error: 'The skill group was not saved', fields });
    };
    const edit = skillGroupEditSchema.safeParse(body);
    if (!edit.success) return refuse(fieldErrors(edit.error));
    const { technologies, ...group } = edit.data;

    const listed = await db.technology.count({
      where: { id: { in: technologies.map(({ id }) => id) } },
    });
    if (listed !== technologies.length) {
      return refuse({
        technologies: 'A technology is no longer listed. Reload and try again.',
      });
    }
    return {
      group,
      technologies: technologies.map(({ id, hidden }, position) => ({
        technologyId: id,
        hidden,
        position,
      })),
    };
  }

  router.get('/skill-groups', async (_request, response) => {
    response.json(await all());
  });

  router.post('/skill-groups', async (request, response) => {
    const data = await readGroup(request.body, response);
    if (!data) return;
    const last = await db.skillGroup.aggregate({ _max: { position: true } });
    await db.skillGroup.create({
      data: {
        ...data.group,
        position: (last._max.position ?? 0) + 1,
        technologies: { create: data.technologies },
      },
    });
    await changed(response, 201);
  });

  // * Declared before `/:id`, which would otherwise take "order" for an id.
  router.put('/skill-groups/order', async (request, response) => {
    const ids = newOrder(
      request.body,
      await db.skillGroup.findMany({ select: { id: true } })
    );
    if (!ids) {
      response.status(400).json({ error: staleOrder });
      return;
    }
    await db.$transaction(
      ids.map((id, position) =>
        db.skillGroup.update({ where: { id }, data: { position } })
      )
    );
    await changed(response);
  });

  router.put('/skill-groups/:id', async (request, response) => {
    const id = toId(request.params.id);
    if ((await db.skillGroup.count({ where: { id } })) === 0) {
      notFound(response);
      return;
    }
    const data = await readGroup(request.body, response);
    if (!data) return;
    await db.skillGroup.update({
      where: { id },
      data: {
        ...data.group,
        // * Replaced as a whole, in the one transaction Prisma gives a nested write.
        technologies: { deleteMany: {}, create: data.technologies },
      },
    });
    await changed(response);
  });

  router.delete('/skill-groups/:id', async (request, response) => {
    const { count } = await db.skillGroup.deleteMany({
      where: { id: toId(request.params.id) },
    });
    if (count === 0) {
      notFound(response);
      return;
    }
    await changed(response);
  });

  return router;
}
