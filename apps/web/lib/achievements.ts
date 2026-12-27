import { achievementsSchema } from '@portfolio/contracts';
import { fetchContent } from './fetch-content';

export async function getAchievements() {
  'use cache';
  return fetchContent(
    '/achievements',
    achievementsSchema,
    'achievements',
    'sections'
  );
}
