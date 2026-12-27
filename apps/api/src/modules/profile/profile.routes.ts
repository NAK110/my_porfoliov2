import { profileEditSchema, profileSchema } from '@portfolio/contracts';
import { Router } from 'express';
import type { Db, DbClient } from '../../shared/db';
import { fieldErrors } from '../../shared/field-errors';
import type { RefreshSite } from '../../shared/refresh-site';
import type { FileStorage } from '../../shared/storage';
import { images, pdfs, receiveFile, storeFile } from '../../shared/upload';

export function readProfile(db: DbClient) {
  return db.profile.findUnique({ where: { id: 1 } });
}

export function profileRoutes(db: Db) {
  const router = Router();

  router.get('/profile', async (_request, response) => {
    const profile = await readProfile(db);
    if (!profile) {
      response.status(404).json({ error: 'No Profile yet' });
      return;
    }
    // * The schema drops columns that are not part of the public response, such as the id.
    response.json(profileSchema.parse(profile));
  });

  return router;
}

// ! Mount only on the Owner router, which checks the session first.
export function profileOwnerRoutes(
  db: Db,
  refreshSite: RefreshSite,
  storage: FileStorage
) {
  const router = Router();

  router.put('/profile', async (request, response) => {
    const edit = profileEditSchema.safeParse(request.body);
    if (!edit.success) {
      response.status(400).json({
        error: 'The Profile was not saved',
        fields: fieldErrors(edit.error),
      });
      return;
    }
    const [saved] = await db.profile.updateManyAndReturn({
      where: { id: 1 },
      data: edit.data,
    });
    if (!saved) {
      response.status(404).json({ error: 'No Profile yet' });
      return;
    }
    response.json({
      profile: profileSchema.parse(saved),
      refreshed: await refreshSite('profile'),
    });
  });

  for (const [field, kind] of [
    ['portrait', images],
    ['resume', pdfs],
  ] as const) {
    router.put(`/profile/${field}`, receiveFile, async (request, response) => {
      const refuse = (message: string) =>
        response.status(400).json({
          error: 'The file was not uploaded',
          fields: { file: message },
        });
      // * Checked first, so that no file is stored for a Profile that is not there.
      if ((await db.profile.count()) === 0) {
        response.status(404).json({ error: 'No Profile yet' });
        return;
      }
      if (!request.file) {
        refuse('Choose a file');
        return;
      }
      const address = await storeFile(
        storage,
        field,
        kind,
        request.file.buffer
      );
      if (!address) {
        refuse(kind.refusal);
        return;
      }
      const saved = await db.profile.update({
        where: { id: 1 },
        data: { [field]: address },
      });
      response.json({
        profile: profileSchema.parse(saved),
        refreshed: await refreshSite('profile'),
      });
    });
  }

  return router;
}
