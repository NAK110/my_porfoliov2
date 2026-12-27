import {
  ownerRolesSchema,
  roleEditSchema,
  rolesSchema,
} from '@portfolio/contracts';
import { Router, type Response } from 'express';
import type { Db } from '../../shared/db';
import { fieldErrors } from '../../shared/field-errors';
import { inOrder, newOrder, staleOrder, toId } from '../../shared/ordered-list';
import type { RefreshSite } from '../../shared/refresh-site';
import type { FileStorage } from '../../shared/storage';
import { images, receiveFile, storeFile } from '../../shared/upload';
import { visibleSections } from '../sections';
import { findTechnologies } from '../skills';
import { withTechnologyIds } from './company-work.routes';

export function roleRoutes(db: Db) {
  const router = Router();

  router.get('/roles', async (_request, response) => {
    const found = await db.role.findMany({
      where: { hidden: false },
      orderBy: inOrder,
      include: {
        companyWork: {
          where: { hidden: false },
          orderBy: inOrder,
          include: withTechnologyIds,
        },
      },
    });
    // * A Role with visible Company work belongs to one Section, and any other Role to another.
    const sections = await visibleSections(db);
    const roles = found.filter(role =>
      sections.includes(
        role.companyWork.length > 0 ? 'current-roles' : 'other-roles'
      )
    );
    const technologies = new Map(
      (
        await findTechnologies(
          db,
          roles.flatMap(role =>
            role.companyWork.flatMap(work =>
              work.technologies.map(tag => tag.technologyId)
            )
          )
        )
      ).map(technology => [technology.id, technology])
    );
    response.json(
      rolesSchema.parse(
        roles.map(role => ({
          ...role,
          companyWork: role.companyWork.map(work => ({
            ...work,
            points: (work.points as { hidden: boolean }[]).filter(
              point => !point.hidden
            ),
            technologies: work.technologies.map(tag =>
              technologies.get(tag.technologyId)
            ),
          })),
        }))
      )
    );
  });

  return router;
}

export async function listRoles(db: Db) {
  return ownerRolesSchema.parse(await db.role.findMany({ orderBy: inOrder }));
}

// ! Mount only on the Owner router, which checks the session first.
export function roleOwnerRoutes(
  db: Db,
  refreshSite: RefreshSite,
  storage: FileStorage
) {
  const router = Router();

  const all = () => listRoles(db);

  const changed = async (response: Response, status = 200) => {
    response.status(status).json({
      roles: await all(),
      refreshed: await refreshSite('roles'),
    });
  };

  const notFound = (response: Response) => {
    response.status(404).json({ error: 'No such Role' });
  };

  // * Answers what to store, or nothing after telling the Owner what is wrong.
  function readRole(body: unknown, response: Response) {
    const edit = roleEditSchema.safeParse(body);
    if (!edit.success) {
      response.status(400).json({
        error: 'The Role was not saved',
        fields: fieldErrors(edit.error),
      });
      return;
    }
    const { endMonth, url } = edit.data;
    return { ...edit.data, endMonth: endMonth || null, url: url || null };
  }

  router.get('/roles', async (_request, response) => {
    response.json(await all());
  });

  router.post('/roles', async (request, response) => {
    const data = readRole(request.body, response);
    if (!data) return;
    const last = await db.role.aggregate({ _max: { position: true } });
    await db.role.create({
      data: { ...data, position: (last._max.position ?? 0) + 1 },
    });
    await changed(response, 201);
  });

  // * Declared before `/:id`, which would otherwise take "order" for an id.
  router.put('/roles/order', async (request, response) => {
    const ids = newOrder(
      request.body,
      await db.role.findMany({ select: { id: true } })
    );
    if (!ids) {
      response.status(400).json({ error: staleOrder });
      return;
    }
    await db.$transaction(
      ids.map((id, position) =>
        db.role.update({ where: { id }, data: { position } })
      )
    );
    await changed(response);
  });

  router.put('/roles/:id', async (request, response) => {
    const data = readRole(request.body, response);
    if (!data) return;
    const { count } = await db.role.updateMany({
      where: { id: toId(request.params.id) },
      data,
    });
    if (count === 0) {
      notFound(response);
      return;
    }
    await changed(response);
  });

  router.put('/roles/:id/logo', receiveFile, async (request, response) => {
    const id = toId(request.params.id);
    const refuse = (message: string) =>
      response.status(400).json({
        error: 'The file was not uploaded',
        fields: { file: message },
      });
    // * Checked first, so that no file is stored for a Role that is not there.
    if ((await db.role.count({ where: { id } })) === 0) {
      notFound(response);
      return;
    }
    if (!request.file) {
      refuse('Choose a file');
      return;
    }
    const logo = await storeFile(storage, 'role', images, request.file.buffer);
    if (!logo) {
      refuse(images.refusal);
      return;
    }
    await db.role.update({ where: { id }, data: { logo } });
    await changed(response);
  });

  router.delete('/roles/:id/logo', async (request, response) => {
    const { count } = await db.role.updateMany({
      where: { id: toId(request.params.id) },
      data: { logo: null },
    });
    if (count === 0) {
      notFound(response);
      return;
    }
    await changed(response);
  });

  router.delete('/roles/:id', async (request, response) => {
    const { count } = await db.role.deleteMany({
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
