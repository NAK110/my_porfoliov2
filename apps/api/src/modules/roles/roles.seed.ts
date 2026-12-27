import { readFile } from 'node:fs/promises';
import type { Db } from '../../shared/db';
import type { FileStorage } from '../../shared/storage';
import { images, storeFile } from '../../shared/upload';

const roles = [
  {
    organisation: 'Delightech',
    title: 'Full-Stack Developer',
    startMonth: '2025-09',
    url: 'https://delightech.com.kh',
    summary: '',
    logo: 'delightech.png',
  },
  {
    organisation: 'Bambii Coffee',
    title: 'Project Manager and Software Developer',
    startMonth: '2025-03',
    endMonth: '2026-05',
    summary:
      "Mobile app and backend for a coffee shop's ordering and inventory, with ABA KHQR for seemless payment.",
    // * Rendered from the SVG the site used to serve, which the API would refuse.
    logo: 'bambii.png',
  },
  {
    organisation: 'SmartBox Cambodia',
    title: 'Co-Founder and CTO',
    startMonth: '2023-11',
    endMonth: '2026-07',
    url: 'https://smartbox-cambodia.vercel.app/',
    summary:
      'IoT smart lockers for parcels: Laravel backend, MQTT, Telegram bot and microcontrollers on AWS.',
    logo: 'smartbox.png',
  },
];

// * Only fills an empty list, so seeding twice cannot undo the Owner's edits.
export async function seedRoles(db: Db, storage: FileStorage) {
  if (await db.role.count()) return;

  const data = [];
  for (const [position, role] of roles.entries()) {
    const content = await readFile(
      new URL(`../../../seed-assets/${role.logo}`, import.meta.url)
    );
    const logo = await storeFile(storage, 'role', images, content);
    if (!logo) throw new Error(`${role.logo} is not a file the API accepts`);
    data.push({ ...role, logo, position });
  }
  await db.role.createMany({ data });
}
