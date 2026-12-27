import type { Db } from '../../shared/db';

const links = [
  { label: 'GitHub', url: 'https://github.com/NAK110' },
  {
    label: 'LinkedIn',
    url: 'https://www.linkedin.com/in/kosal-vathanak-446230283/',
  },
  { label: 'Telegram', url: 'https://t.me/vathanakkosal' },
];

// * Only fills an empty list, so seeding twice cannot undo the Owner's edits.
export async function seedContactLinks(db: Db) {
  if (await db.contactLink.count()) return;
  await db.contactLink.createMany({
    data: links.map((link, position) => ({ ...link, position })),
  });
}
