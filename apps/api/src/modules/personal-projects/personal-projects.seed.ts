import type { Db } from '../../shared/db';

const projects = [
  {
    name: 'Doomsday Countdown',
    summary:
      'Countdown for any event, shared or embedded as a link with no database or accounts. Built with Next.js, tested with Vitest and Playwright.',
    links: [
      { label: 'Live', url: 'https://countdown.vathanakkosal.site/' },
      { label: 'Code', url: 'https://github.com/NAK110/doomday-countdown' },
    ],
  },
  {
    name: 'E-invitation',
    summary:
      'Event invitation with an animated envelope, guest replies and a host page with CSV export. Built with Next.js, Prisma and PostgreSQL.',
    links: [{ label: 'Code', url: 'https://github.com/NAK110/e-invitation' }],
  },
  {
    name: 'Luxora',
    summary:
      'Product management app with role-based access, built with Laravel and React.',
    links: [
      { label: 'Code', url: 'https://github.com/NAK110/nak_products' },
      { label: 'Video', url: 'https://www.youtube.com/watch?v=GYvLeLIWc60' },
    ],
  },
  {
    name: 'CorpseHoarder',
    summary:
      'Godot game where you decide which spirits may reincarnate and which are impostors.',
    links: [
      { label: 'Play', url: 'https://nak110.itch.io/corpse-hoarder' },
      { label: 'Code', url: 'https://github.com/NAK110/CorpseHoarder' },
      { label: 'Video', url: 'https://www.youtube.com/watch?v=I3YNO2YVRb0' },
    ],
  },
  {
    name: 'NAK Scrum',
    summary:
      'Scrum tool where the Product Owner supplies work and the Scrum Master assigns it on a timeline.',
    links: [{ label: 'Code', url: 'https://github.com/NAK110/NAK_SCRUM' }],
  },
];

// * Only fills an empty list, so seeding twice cannot undo the Owner's edits.
export async function seedPersonalProjects(db: Db) {
  if (await db.personalProject.count()) return;
  for (const [position, { links, ...project }] of projects.entries()) {
    await db.personalProject.create({
      data: {
        ...project,
        position,
        links: {
          create: links.map((link, position) => ({ ...link, position })),
        },
      },
    });
  }
}
