import type { Profile } from '@portfolio/contracts';
import type { Db } from '../../shared/db';

const profile: Profile = {
  name: 'Kosal Vathanak',
  headline: 'Full-Stack Developer',
  location: 'Phnom Penh, Cambodia',
  introduction:
    "I'm a full-stack developer who works mostly in TypeScript. I take products from database to screen and keep the servers they run on healthy. My work covers lending systems, company websites, mobile backends, smart parcel lockers and games.",
  email: 'vathanak110@gmail.com',
  portrait: '/portrait.jpg',
  pageTitle: 'Kosal Vathanak | Full-Stack Developer',
  pageDescription:
    'Kosal Vathanak is a full-stack developer in Phnom Penh who builds APIs, dashboards, websites and payment flows, and keeps them running.',
  resume: '/resume.pdf',
};

// * The empty `update` leaves existing content alone, so seeding twice cannot undo the Owner's edits.
export async function seedProfile(db: Db) {
  await db.profile.upsert({
    where: { id: 1 },
    create: profile,
    update: {},
  });
}
