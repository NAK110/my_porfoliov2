import { rolesSchema, type Role } from '@portfolio/contracts';
import { periodName } from './dates';
import { fetchContent } from './fetch-content';

export async function getRoles() {
  'use cache';
  // * Company work names its technologies, which the Owner may rename.
  return fetchContent('/roles', rolesSchema, 'roles', 'skills', 'sections');
}

export function periodOf({ startMonth, endMonth }: Role) {
  return periodName(startMonth, endMonth);
}
