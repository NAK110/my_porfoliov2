import type { DbClient } from '../../shared/db';

const achievements = [
  {
    title: 'Seed funding, 5th Bandos Digital Startup Competition',
    organisation:
      'National Incubation Center of Cambodia, with the SmartBox team',
    url: 'https://www.facebook.com/share/p/16zSjNxy5m/',
    date: '2024',
  },
];

export async function seedAchievements(db: DbClient) {
  await db.achievement.createMany({
    data: achievements.map((entry, position) => ({ ...entry, position })),
  });
}
