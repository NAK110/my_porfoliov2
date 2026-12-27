import { sectionsSchema } from '@portfolio/contracts';
import { fetchContent } from './fetch-content';

export async function getSections() {
  'use cache';
  return fetchContent('/sections', sectionsSchema, 'sections');
}
