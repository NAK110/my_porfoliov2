import {
  ownerPersonalProjectsSchema,
  personalProjectEditSchema,
  personalProjectsSchema,
  type PersonalProjectEdit,
} from '@portfolio/contracts';
import { Router, type Response } from 'express';
import type { Db } from '../../shared/db';
import { fieldErrors } from '../../shared/field-errors';
import { inOrder, newOrder, staleOrder, toId } from '../../shared/ordered-list';
import type { RefreshSite } from '../../shared/refresh-site';
import { visibleSections } from '../sections';

export function personalProjectRoutes(db: Db) {
  const router = Router();

  router.get('/personal-projects', async (_request, response) => {
    if (!(await visibleSections(db)).includes('personal-projects')) {
      response.json([]);
      return;
    }
    const projects = await db.personalProject.findMany({
      where: { hidden: false },
      orderBy: inOrder,
      include: { links: { where: { hidden: false }, orderBy: inOrder } },
    });
    response.json(personalProjectsSchema.parse(projects));
  });

  return router;
}

const positioned = (links: PersonalProjectEdit['links']) =>
  links.map((link, position) => ({ ...link, position }));

export async function listPersonalProjects(db: Db) {
  return ownerPersonalProjectsSchema.parse(
    await db.personalProject.findMany({
      orderBy: inOrder,
      include: { links: { orderBy: inOrder } },
    })
  );
}

// ! Mount only on the Owner router, which checks the session first.
export function personalProjectOwnerRoutes(db: Db, refreshSite: RefreshSite) {
  const router = Router();

  const all = () => listPersonalProjects(db);

  // * Every change answers the whole list, so the Portal never has to piece it together.
  const changed = async (response: Response, status = 200) => {
    response.status(status).json({
      projects: await all(),
      refreshed: await refreshSite('personal-projects'),
    });
  };

  const notFound = (response: Response) => {
    response.status(404).json({ error: 'No such personal project' });
  };

  router.get('/personal-projects', async (_request, response) => {
    response.json(await all());
  });

  router.post('/personal-projects', async (request, response) => {
    const edit = personalProjectEditSchema.safeParse(request.body);
    if (!edit.success) {
      refuse(response, fieldErrors(edit.error));
      return;
    }
    const { links, ...project } = edit.data;
    const last = await db.personalProject.aggregate({
      _max: { position: true },
    });
    await db.personalProject.create({
      data: {
        ...project,
        position: (last._max.position ?? 0) + 1,
        links: { create: positioned(links) },
      },
    });
    await changed(response, 201);
  });

  // * Declared before `/:id`, which would otherwise take "order" for an id.
  router.put('/personal-projects/order', async (request, response) => {
    const ids = newOrder(
      request.body,
      await db.personalProject.findMany({ select: { id: true } })
    );
    if (!ids) {
      response.status(400).json({ error: staleOrder });
      return;
    }
    await db.$transaction(
      ids.map((id, position) =>
        db.personalProject.update({ where: { id }, data: { position } })
      )
    );
    await changed(response);
  });

  router.put('/personal-projects/:id', async (request, response) => {
    const id = toId(request.params.id);
    if ((await db.personalProject.count({ where: { id } })) === 0) {
      notFound(response);
      return;
    }
    const edit = personalProjectEditSchema.safeParse(request.body);
    if (!edit.success) {
      refuse(response, fieldErrors(edit.error));
      return;
    }
    const { links, ...project } = edit.data;
    await db.personalProject.update({
      where: { id },
      data: {
        ...project,
        // * Replaced as a whole, in the one transaction Prisma gives a nested write.
        links: { deleteMany: {}, create: positioned(links) },
      },
    });
    await changed(response);
  });

  router.delete('/personal-projects/:id', async (request, response) => {
    const { count } = await db.personalProject.deleteMany({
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

function refuse(response: Response, fields: Record<string, string>) {
  response.status(400).json({ error: 'The project was not saved', fields });
}
