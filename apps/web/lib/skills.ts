import { skillsSchema, technologyStripSchema } from '@portfolio/contracts';
import { fetchContent } from './fetch-content';

export async function getSkills() {
  'use cache';
  return fetchContent('/skills', skillsSchema, 'skills', 'sections');
}

export async function getTechnologyStrip() {
  'use cache';
  return fetchContent('/technology-strip', technologyStripSchema, 'skills');
}
