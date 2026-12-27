import { profileSchema } from '@portfolio/contracts';
import { fetchContent } from './fetch-content';

export async function getProfile() {
  'use cache';
  return fetchContent('/profile', profileSchema, 'profile');
}
