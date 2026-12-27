import { personalProjectsSchema } from '@portfolio/contracts';
import { fetchContent } from './fetch-content';

export async function getPersonalProjects() {
  'use cache';
  return fetchContent(
    '/personal-projects',
    personalProjectsSchema,
    'personal-projects',
    'sections'
  );
}
