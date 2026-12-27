import type { Db } from '../../shared/db';

const education = [
  {
    title: 'BSc in Computer Science',
    institution: 'Paragon International University',
    url: 'https://paragoniu.edu.kh/',
    startDate: '2022-01',
    endDate: '2025-08',
  },
  {
    title: 'Advanced English Diploma, IELTS 7.0',
    institution: 'Australian Centre of Education',
    url: 'https://acecambodia.org/',
    startDate: '2018',
    endDate: '2021',
  },
];

// * Only fills an empty list, so seeding twice cannot undo the Owner's edits.
export async function seedEducation(db: Db) {
  if (await db.education.count()) return;
  await db.education.createMany({
    data: education.map((entry, position) => ({ ...entry, position })),
  });
}
