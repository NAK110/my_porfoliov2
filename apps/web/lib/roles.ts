import { rolesSchema, type Role } from '@portfolio/contracts';
import { cacheLife, cacheTag } from 'next/cache';

export async function getRoles() {
  'use cache';
  // * Company work names its technologies, which the Owner may rename.
  cacheTag('roles', 'skills');
  // * The long expiry keeps serving the last good copy while the API or database is down.
  cacheLife({ stale: 300, revalidate: 3600, expire: 31_536_000 });

  const response = await fetch(`${process.env.API_URL}/roles`);
  // ! Throwing fails the build, so an unreachable API can never publish a page without Roles.
  if (!response.ok) {
    throw new Error(`Roles request failed with ${response.status}`);
  }
  return rolesSchema.parse(await response.json());
}

// * en-US, because en-GB abbreviates September as "Sept".
const monthFormat = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
});

const monthName = (month: string) =>
  monthFormat.format(new Date(`${month}-01`));

export function periodOf({ startMonth, endMonth }: Role) {
  return `${monthName(startMonth)} to ${endMonth ? monthName(endMonth) : 'present'}`;
}
