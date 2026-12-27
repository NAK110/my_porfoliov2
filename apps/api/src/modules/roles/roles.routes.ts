import {
  currentRoleSchema,
  ownerRolesSchema,
  roleEditSchema,
  rolesSchema,
} from '@portfolio/contracts';
import { Router, type Response } from 'express';
import type { Db, DbClient } from '../../shared/db';
import { fieldErrors } from '../../shared/field-errors';
import {
  inOrder,
  listAnswers,
  orderRoute,
  positionAfter,
  toId,
} from '../../shared/ordered-list';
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
              work.technologies.map(link => link.technologyId)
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
            technologies: work.technologies.map(link =>
              technologies.get(link.technologyId)
            ),
          })),
        }))
      )
    );
  });

  // * For the structured data, which names the employer whether or not the Sections are shown.
  router.get('/current-role', async (_request, response) => {
    const current = await db.role.findFirst({
      where: { hidden: false, endMonth: null },
      orderBy: inOrder,
    });
    response.json(currentRoleSchema.parse(current));
  });

  return router;
}

export async function listRoles(db: DbClient) {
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

  const { changed, notFound, changedOne } = listAnswers(
    'roles',
    all,
    () => refreshSite('roles'),
    'No such Role'
  );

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
      data: { ...data, position: positionAfter(last) },
    });
    await changed(response, 201);
  });

  orderRoute(
    router,
    '/roles',
    db,
    changed,
    () => db.role.findMany({ select: { id: true } }),
    (id, position) => db.role.update({ where: { id }, data: { position } })
  );

  router.put('/roles/:id', async (request, response) => {
    const data = readRole(request.body, response);
    if (!data) return;
    const { count } = await db.role.updateMany({
      where: { id: toId(request.params.id) },
      data,
    });
    await changedOne(response, count);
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
    await changedOne(response, count);
  });

  router.delete('/roles/:id', async (request, response) => {
    const { count } = await db.role.deleteMany({
      where: { id: toId(request.params.id) },
    });
    await changedOne(response, count);
  });

  return router;
}
