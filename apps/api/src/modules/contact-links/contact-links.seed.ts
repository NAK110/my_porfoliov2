import type { DbClient } from '../../shared/db';

const links = [
  { label: 'GitHub', url: 'https://github.com/NAK110' },
  {
    label: 'LinkedIn',
    url: 'https://www.linkedin.com/in/kosal-vathanak-446230283/',
  },
  { label: 'Telegram', url: 'https://t.me/vathanakkosal' },
];

export async function seedContactLinks(db: DbClient) {
  await db.contactLink.createMany({
    data: links.map((link, position) => ({ ...link, position })),
  });
}
