import { contactLinksSchema } from '@portfolio/contracts';
import { fetchContent } from './fetch-content';

export async function getContactLinks() {
  'use cache';
  return fetchContent('/contact-links', contactLinksSchema, 'contact-links');
}
