import type { Db } from '../../shared/db';

const achievements = [
  {
    title: 'Seed funding, 5th Bandos Digital Startup Competition',
    organisation:
      'National Incubation Center of Cambodia, with the SmartBox team',
    url: 'https://www.facebook.com/share/p/16zSjNxy5m/',
    date: '2024',
  },
];

// * Only fills an empty list, so seeding twice cannot undo the Owner's edits.
export async function seedAchievements(db: Db) {
  if (await db.achievement.count()) return;
  await db.achievement.createMany({
    data: achievements.map((entry, position) => ({ ...entry, position })),
  });
}
