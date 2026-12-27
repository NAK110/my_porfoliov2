import {
  companyWorkEditSchema,
  ownerCompanyWorkListSchema,
} from '@portfolio/contracts';
import { Router, type Response } from 'express';
import type { Db } from '../../shared/db';
import { fieldErrors } from '../../shared/field-errors';
import { inOrder, newOrder, staleOrder, toId } from '../../shared/ordered-list';
import type { RefreshSite } from '../../shared/refresh-site';
import { findTechnologies } from '../skills';

export const withTechnologyIds = {
  technologies: {
    orderBy: { position: 'asc' as const },
    select: { technologyId: true },
  },
};

export async function listCompanyWork(db: Db) {
  const list = await db.companyWork.findMany({
    orderBy: inOrder,
    include: withTechnologyIds,
  });
  return ownerCompanyWorkListSchema.parse(
    list.map(work => ({
      ...work,
      technologyIds: work.technologies.map(tag => tag.technologyId),
    }))
  );
}

// ! Mount only on the Owner router, which checks the session first.
export function companyWorkOwnerRoutes(db: Db, refreshSite: RefreshSite) {
  const router = Router();

  const all = () => listCompanyWork(db);

  const changed = async (response: Response, status = 200) => {
    response.status(status).json({
      companyWork: await all(),
      refreshed: await refreshSite('roles'),
    });
  };

  const notFound = (response: Response) => {
    response.status(404).json({ error: 'No such Company work' });
  };

  // * Answers what to store, or nothing after telling the Owner what is wrong.
  async function readWork(body: unknown, response: Response) {
    const refuse = (fields: Record<string, string>) => {
      response
        .status(400)
        .json({ error: 'The Company work was not saved', fields });
    };
    const edit = companyWorkEditSchema.safeParse(body);
    if (!edit.success) return refuse(fieldErrors(edit.error));
    const { technologyIds, ...work } = edit.data;

    if ((await db.role.count({ where: { id: toId(work.roleId) } })) === 0) {
      return refuse({ roleId: 'That Role is no longer listed' });
    }
    const listed = await findTechnologies(db, technologyIds);
    if (listed.length !== technologyIds.length) {
      return refuse({
        technologyIds:
          'A technology is no longer listed. Reload and try again.',
      });
    }
    return {
      work,
      technologies: technologyIds.map((technologyId, position) => ({
        technologyId,
        position,
      })),
    };
  }

  router.get('/company-work', async (_request, response) => {
    response.json(await all());
  });

  router.post('/company-work', async (request, response) => {
    const data = await readWork(request.body, response);
    if (!data) return;
    const last = await db.companyWork.aggregate({ _max: { position: true } });
    await db.companyWork.create({
      data: {
        ...data.work,
        position: (last._max.position ?? 0) + 1,
        technologies: { create: data.technologies },
      },
    });
    await changed(response, 201);
  });

  // * Declared before `/:id`, which would otherwise take "order" for an id.
  // * One order covers every Role, so each Role's Company work follows its place in it.
  router.put('/company-work/order', async (request, response) => {
    const ids = newOrder(
      request.body,
      await db.companyWork.findMany({ select: { id: true } })
    );
    if (!ids) {
      response.status(400).json({ error: staleOrder });
      return;
    }
    await db.$transaction(
      ids.map((id, position) =>
        db.companyWork.update({ where: { id }, data: { position } })
      )
    );
    await changed(response);
  });

  router.put('/company-work/:id', async (request, response) => {
    const id = toId(request.params.id);
    if ((await db.companyWork.count({ where: { id } })) === 0) {
      notFound(response);
      return;
    }
    const data = await readWork(request.body, response);
    if (!data) return;
    await db.companyWork.update({
      where: { id },
      data: {
        ...data.work,
        technologies: { deleteMany: {}, create: data.technologies },
      },
    });
    await changed(response);
  });

  router.delete('/company-work/:id', async (request, response) => {
    const { count } = await db.companyWork.deleteMany({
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

// * The names of the Company work that tags each technology, in order.
export async function companyWorkUsingTechnologies(db: Db) {
  const list = await db.companyWork.findMany({
    orderBy: inOrder,
    select: { name: true, ...withTechnologyIds },
  });
  const using = new Map<number, string[]>();
  for (const { name, technologies } of list) {
    for (const { technologyId } of technologies) {
      using.set(technologyId, [...(using.get(technologyId) ?? []), name]);
    }
  }
  return using;
}
