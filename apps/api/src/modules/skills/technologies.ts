import type { DbClient } from '../../shared/db';
import type { FileStorage } from '../../shared/storage';
import { icons, storeFile } from '../../shared/upload';

// * What other modules may read of a technology.
export function findTechnologies(db: DbClient, ids: number[]) {
  return db.technology.findMany({
    where: { id: { in: ids } },
    select: { id: true, name: true },
  });
}

export function listTechnologies(db: DbClient) {
  return db.technology.findMany({ orderBy: { name: 'asc' } });
}

// * Answers the id of each name, adding those not yet listed. They join no skill group.
export async function ensureTechnologies(
  db: DbClient,
  storage: FileStorage,
  wanted: { name: string; simpleIcon?: string; file?: Buffer }[]
) {
  const listed = await db.technology.findMany({
    select: { id: true, name: true },
  });
  const ids = new Map(listed.map(({ id, name }) => [name.toLowerCase(), id]));
  for (const { name, simpleIcon, file } of wanted) {
    if (ids.has(name.toLowerCase())) continue;
    const iconUrl = file
      ? await storeFile(storage, 'technology', icons, file)
      : undefined;
    const { id } = await db.technology.create({
      data: { name, simpleIcon, iconUrl },
    });
    ids.set(name.toLowerCase(), id);
  }
  return new Map(
    wanted.map(({ name }) => [name, ids.get(name.toLowerCase())!])
  );
}
