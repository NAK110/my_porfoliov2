import { readFile } from 'node:fs/promises';
import type { Db } from '../../shared/db';
import type { FileStorage } from '../../shared/storage';
import { ensureTechnologies } from '../skills';

// ! Public text about employer work: describe what a product does, never its business rules or infrastructure.
const companyWork: {
  name: string;
  summary: string;
  links?: { label: string; url: string }[];
  points: { label: string; text: string }[];
  stack: string[];
}[] = [
  {
    name: 'Technical leadership',
    summary:
      'I lead a team of four developers, including me, that covers different parts of the product, from the mobile app to the chat system.',
    points: [
      {
        label: 'Team',
        text: 'Plan the work as Scrum Master, review code and build alongside the team.',
      },
      {
        label: 'Architecture',
        text: "Design how the company's systems fit together and manage its servers.",
      },
      {
        label: 'Operations',
        text: 'Take bug reports and improvement requests from the operations team and see them through.',
      },
      {
        label: 'Data',
        text: 'Work with the data team to connect our systems to their dashboards.',
      },
    ],
    stack: [],
  },
  {
    name: 'Loan origination system',
    summary:
      "The system a lender uses to handle a loan, from the borrower's application to the last repayment. I wrote most of the server side and led the screens that staff work in.",
    points: [
      {
        label: 'Money in and out',
        text: 'Connected ABA and Wing, so loans are paid out and repaid through the system.',
      },
      {
        label: 'Identity checks',
        text: 'Added online ID verification (eKYC, through CamDX) to confirm borrowers are who they say they are.',
      },
      {
        label: 'Reliable payouts',
        text: 'Redesigned Wing payouts to record each loan before the money is sent, so a failure does not lead to a second payment.',
      },
      {
        label: 'Speed',
        text: 'Fixed slow application lists, and cut the database work behind loan drafts by more than half.',
      },
      {
        label: 'Safety',
        text: 'Limited each staff member to the actions their role allows, and wrote automated tests that catch mistakes before release.',
      },
    ],
    stack: [
      'TypeScript',
      'Express',
      'Prisma',
      'MySQL',
      'Redis',
      'BullMQ',
      'React',
      'TanStack',
    ],
  },
  {
    name: 'Company websites and CMS',
    links: [
      { label: 'Delightech', url: 'https://delightech.com.kh' },
      { label: 'LuyLeun', url: 'https://luyleun.com' },
    ],
    summary:
      'The public websites for Delightech and LuyLeun, in Khmer and English, and the tool staff use to update them. I built both.',
    points: [
      {
        label: 'Easy updates',
        text: 'Staff can change website content themselves, without a developer.',
      },
      {
        label: 'Fewer mistakes',
        text: 'Moved the websites and the editing tool into one codebase, where they share the same data rules.',
      },
      {
        label: 'Data protection',
        text: 'Set up automatic database backups that are test-restored, with each result reported to the team.',
      },
    ],
    stack: [
      'Next.js',
      'Express',
      'Prisma',
      'PostgreSQL',
      'Zod',
      'Docker',
      'AWS',
    ],
  },
  {
    name: 'Company monitoring',
    summary:
      "A system that watches the company's servers and applications. I built it on my own.",
    points: [
      {
        label: 'Early warning',
        text: 'Sends the team a Telegram alert when a server or service has a problem.',
      },
      {
        label: 'Faster fixes',
        text: 'Keeps errors, speed and uptime records in one place, so the team can trace a problem to its cause.',
      },
    ],
    stack: ['Prometheus', 'Grafana', 'Elasticsearch', 'Kibana', 'Uptime Kuma'],
  },
];

// * For the stack names that are not listed yet: a Simple Icons identifier, or a file in seed-assets.
// * Simple Icons has no BullMQ logo, so bullmq.png is a placeholder until the Owner replaces it.
const icons: Record<string, string> = {
  AWS: 'aws.png',
  BullMQ: 'bullmq.png',
  Docker: 'docker',
  Elasticsearch: 'elasticsearch',
  Express: 'express',
  Grafana: 'grafana',
  Kibana: 'kibana',
  MySQL: 'mysql',
  'Next.js': 'nextdotjs',
  PostgreSQL: 'postgresql',
  Prisma: 'prisma',
  Prometheus: 'prometheus',
  React: 'react',
  Redis: 'redis',
  TanStack: 'tanstack',
  TypeScript: 'typescript',
  'Uptime Kuma': 'uptimekuma',
  Zod: 'zod',
};

async function technology(name: string) {
  const icon = icons[name]!;
  if (!icon.endsWith('.png')) return { name, simpleIcon: icon };
  const file = await readFile(
    new URL(`../../../seed-assets/${icon}`, import.meta.url)
  );
  return { name, file };
}

// * Only fills an empty list, so seeding twice cannot undo the Owner's edits.
export async function seedCompanyWork(db: Db, storage: FileStorage) {
  if (await db.companyWork.count()) return;
  // * The current Role there comes first, should the Owner have been promoted.
  const role = await db.role.findFirst({
    where: { organisation: 'Delightech' },
    orderBy: [{ endMonth: { sort: 'desc', nulls: 'first' } }],
  });
  if (!role) return;

  const names = [...new Set(companyWork.flatMap(work => work.stack))];
  const ids = await ensureTechnologies(
    db,
    storage,
    await Promise.all(names.map(technology))
  );

  // * All or nothing: a half-filled list would be left alone by the next run.
  await db.$transaction(
    companyWork.map(({ stack, points, links = [], ...work }, position) =>
      db.companyWork.create({
        data: {
          ...work,
          roleId: role.id,
          position,
          links,
          points: points.map(point => ({ ...point, hidden: false })),
          technologies: {
            create: stack.map((name, index) => ({
              technologyId: ids.get(name)!,
              position: index,
            })),
          },
        },
      })
    )
  );
}
