import { readFile } from 'node:fs/promises';
import type { DbClient } from '../../shared/db';
import type { FileStorage } from '../../shared/storage';
import { icons, storeFile } from '../../shared/upload';

// * A name with its Simple Icons identifier. AWS has none: later releases dropped its logo,
// * so seed-assets/aws.png is drawn from simple-icons 13.21.0: https://simpleicons.org
const groups: [string, [string, string?][]][] = [
  [
    'Frontend',
    [
      ['React', 'react'],
      ['Next.js', 'nextdotjs'],
      ['Nuxt', 'nuxt'],
      ['TypeScript', 'typescript'],
      ['Tailwind CSS', 'tailwindcss'],
      ['TanStack', 'tanstack'],
    ],
  ],
  [
    'Backend',
    [
      ['Express', 'express'],
      ['Laravel', 'laravel'],
      ['Python', 'python'],
      ['Prisma', 'prisma'],
      ['MariaDB', 'mariadb'],
      ['MySQL', 'mysql'],
      ['PostgreSQL', 'postgresql'],
      ['Redis', 'redis'],
    ],
  ],
  [
    'Operations',
    [
      ['AWS'],
      ['DigitalOcean', 'digitalocean'],
      ['Docker', 'docker'],
      ['Prometheus', 'prometheus'],
      ['Grafana', 'grafana'],
      ['Elasticsearch', 'elasticsearch'],
    ],
  ],
  ['Mobile', [['Flutter', 'flutter']]],
  [
    'Hardware and games',
    [
      ['Arduino', 'arduino'],
      ['MQTT', 'mqtt'],
      ['Godot', 'godotengine'],
    ],
  ],
];

export async function seedSkills(db: DbClient, storage: FileStorage) {
  const logo = await readFile(
    new URL('../../../seed-assets/aws.png', import.meta.url)
  );
  const awsUrl = await storeFile(storage, 'technology', icons, logo);
  if (!awsUrl) throw new Error('aws.png is not a file the API accepts');

  for (const [position, [name, technologies]] of groups.entries()) {
    await db.skillGroup.create({
      data: {
        name,
        position,
        technologies: {
          create: technologies.map(([technology, simpleIcon], index) => ({
            position: index,
            technology: {
              create: {
                name: technology,
                ...(simpleIcon ? { simpleIcon } : { iconUrl: awsUrl }),
              },
            },
          })),
        },
      },
    });
  }
}
