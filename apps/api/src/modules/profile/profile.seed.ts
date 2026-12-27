import { readFile } from 'node:fs/promises';
import type { Profile } from '@portfolio/contracts';
import type { DbClient } from '../../shared/db';
import type { FileStorage } from '../../shared/storage';
import { images, pdfs, storeFile, type FileKind } from '../../shared/upload';

const profile: Omit<Profile, 'portrait' | 'resume'> = {
  name: 'Kosal Vathanak',
  headline: 'Full-Stack Developer',
  location: 'Phnom Penh, Cambodia',
  introduction:
    "I'm a full-stack developer who works mostly in TypeScript. I take products from database to screen and keep the servers they run on healthy. My work covers lending systems, company websites, mobile backends, smart parcel lockers and games.",
  email: 'vathanak110@gmail.com',
  pageTitle: 'Kosal Vathanak | Full-Stack Developer',
  pageDescription:
    'Kosal Vathanak is a full-stack developer in Phnom Penh who builds APIs, dashboards, websites and payment flows, and keeps them running.',
};

export async function seedProfile(db: DbClient, storage: FileStorage) {
  const upload = async (field: string, name: string, kind: FileKind) => {
    const content = await readFile(
      new URL(`../../../seed-assets/${name}`, import.meta.url)
    );
    const address = await storeFile(storage, field, kind, content);
    if (!address) throw new Error(`${name} is not a file the API accepts`);
    return address;
  };

  await db.profile.create({
    data: {
      ...profile,
      portrait: await upload('portrait', 'portrait.jpg', images),
      resume: await upload('resume', 'resume.pdf', pdfs),
    },
  });
}
