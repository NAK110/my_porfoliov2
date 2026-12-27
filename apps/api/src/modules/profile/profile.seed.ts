import { readFile } from 'node:fs/promises';
import type { Profile } from '@portfolio/contracts';
import type { Db } from '../../shared/db';
import type { FileStorage } from '../../shared/storage';
import { images, pdfs, storeFile } from '../../shared/upload';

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

// * The paths that were seeded before uploads existed. The site no longer serves these files.
const files = [
  {
    field: 'portrait',
    old: '/portrait.jpg',
    name: 'portrait.jpg',
    kind: images,
  },
  { field: 'resume', old: '/resume.pdf', name: 'resume.pdf', kind: pdfs },
] as const;

// * Existing content is left alone, so seeding twice cannot undo the Owner's edits.
export async function seedProfile(db: Db, storage: FileStorage) {
  const existing = await db.profile.findUnique({ where: { id: 1 } });
  const addresses = {
    portrait: existing?.portrait ?? files[0].old,
    resume: existing?.resume ?? files[1].old,
  };
  for (const { field, old, name, kind } of files) {
    if (addresses[field] !== old) continue;
    const content = await readFile(
      new URL(`../../../seed-assets/${name}`, import.meta.url)
    );
    const address = await storeFile(storage, field, kind, content);
    if (!address) throw new Error(`${name} is not a file the API accepts`);
    addresses[field] = address;
  }

  await db.profile.upsert({
    where: { id: 1 },
    create: { ...profile, ...addresses },
    update: addresses,
  });
}
