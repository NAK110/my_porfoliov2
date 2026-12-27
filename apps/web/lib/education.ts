import { educationListSchema } from '@portfolio/contracts';
import { fetchContent } from './fetch-content';

export async function getEducation() {
  'use cache';
  return fetchContent(
    '/education',
    educationListSchema,
    'education',
    'sections'
  );
}
