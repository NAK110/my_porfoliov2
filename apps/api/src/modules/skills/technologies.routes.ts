import {
  ownerTechnologiesSchema,
  simpleIconsSchema,
  technologyEditSchema,
} from '@portfolio/contracts';
import { Router, type Request, type Response } from 'express';
import type { Db } from '../../shared/db';
import { fieldErrors } from '../../shared/field-errors';
import { toId } from '../../shared/ordered-list';
import type { RefreshSite } from '../../shared/refresh-site';
import type { FileStorage } from '../../shared/storage';
import { icons, receiveFile, storeFile } from '../../shared/upload';
import { iconOf, isSimpleIcon, searchSimpleIcons } from './icons';

// * Names, by technology id, of what other modules tag with it.
export type TechnologyUsage = (db: Db) => Promise<Map<number, string[]>>;

// ! Mount only on the Owner router, which checks the session first.
export function technologyOwnerRoutes(
  db: Db,
  refreshSite: RefreshSite,
  storage: FileStorage,
  usedElsewhere: TechnologyUsage
) {
  const router = Router();

  const all = async () => {
    const technologies = await db.technology.findMany({
      orderBy: { name: 'asc' },
      include: {
        skillGroups: {
          select: { skillGroup: { select: { name: true } } },
          orderBy: { skillGroup: { position: 'asc' } },
        },
      },
    });
    const elsewhere = await usedElsewhere(db);
    return ownerTechnologiesSchema.parse(
      technologies.map(technology => ({
        ...technology,
        icon: iconOf(technology),
        usedIn: [
          ...technology.skillGroups.map(({ skillGroup }) => skillGroup.name),
          ...(elsewhere.get(technology.id) ?? []),
        ],
      }))
    );
  };

  const changed = async (response: Response, status = 200) => {
    response.status(status).json({
      technologies: await all(),
      refreshed: await refreshSite('skills'),
    });
  };

  const notFound = (response: Response) => {
    response.status(404).json({ error: 'No such technology' });
  };

  // * Answers what to store, or nothing after telling the Owner what is wrong.
  async function readTechnology(
    request: Request,
    response: Response,
    id?: number
  ) {
    const refuse = (fields: Record<string, string>) => {
      response
        .status(400)
        .json({ error: 'The technology was not saved', fields });
    };
    const edit = technologyEditSchema.safeParse(request.body ?? {});
    if (!edit.success) return refuse(fieldErrors(edit.error));
    const { name, simpleIcon } = edit.data;

    // * Compared here: Prisma's case-insensitive `equals` reads `_` and `%` as wildcards.
    const others = await db.technology.findMany({
      where: { id: { not: id } },
      select: { name: true },
    });
    const namesake = others.find(
      other => other.name.toLowerCase() === name.toLowerCase()
    );
    if (namesake) return refuse({ name: `${namesake.name} is already listed` });

    if (request.file && simpleIcon) {
      return refuse({ icon: 'Choose one icon, not both' });
    }
    if (simpleIcon) {
      if (!isSimpleIcon(simpleIcon)) {
        return refuse({ icon: 'Simple Icons has no such icon' });
      }
      return { name, simpleIcon, iconUrl: null };
    }
    if (request.file) {
      const iconUrl = await storeFile(
        storage,
        'technology',
        icons,
        request.file.buffer
      );
      if (!iconUrl) return refuse({ icon: icons.refusal });
      return { name, simpleIcon: null, iconUrl };
    }
    // * An edit without an icon keeps the one it has.
    if (id === undefined) return refuse({ icon: 'Choose an icon' });
    return { name };
  }

  router.get('/simple-icons', (request, response) => {
    response.json(
      simpleIconsSchema.parse(
        searchSimpleIcons(String(request.query.search ?? ''))
      )
    );
  });

  router.get('/technologies', async (_request, response) => {
    response.json(await all());
  });

  router.post('/technologies', receiveFile, async (request, response) => {
    const data = await readTechnology(request, response);
    if (!data) return;
    // * The icon is checked above: a new technology cannot be read without one.
    await db.technology.create({ data });
    await changed(response, 201);
  });

  router.put('/technologies/:id', receiveFile, async (request, response) => {
    const id = toId(request.params.id);
    // * Checked first, so that no file is stored for a technology that is not there.
    if ((await db.technology.count({ where: { id } })) === 0) {
      notFound(response);
      return;
    }
    const data = await readTechnology(request, response, id);
    if (!data) return;
    await db.technology.update({ where: { id }, data });
    await changed(response);
  });

  router.delete('/technologies/:id', async (request, response) => {
    const id = toId(request.params.id);
    const technology = (await all()).find(technology => technology.id === id);
    if (!technology) {
      notFound(response);
      return;
    }
    if (technology.usedIn.length > 0) {
      response.status(409).json({
        error: `Remove it from these skill groups or Company work first: ${technology.usedIn.join(', ')}`,
      });
      return;
    }
    await db.technology.delete({ where: { id } });
    await changed(response);
  });

  return router;
}
