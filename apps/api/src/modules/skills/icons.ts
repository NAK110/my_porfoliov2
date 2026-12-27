import type { Icon } from '@portfolio/contracts';
import * as simpleIcons from 'simple-icons';

const all = Object.values(simpleIcons);
const bySlug = new Map(all.map(icon => [icon.slug, icon]));

export const isSimpleIcon = (slug: string) => bySlug.has(slug);

export function iconOf(technology: {
  simpleIcon: string | null;
  iconUrl: string | null;
}): Icon {
  if (technology.iconUrl) return { url: technology.iconUrl };
  // * Empty when a later Simple Icons release has dropped the logo, which shows the name alone.
  return { path: bySlug.get(technology.simpleIcon ?? '')?.path ?? '' };
}

export function searchSimpleIcons(search: string) {
  const wanted = search.trim().toLowerCase();
  if (!wanted) return [];
  // * Titles that start with the search come first, shortest first, so "react" finds React.
  const rank = (title: string) =>
    title.toLowerCase().startsWith(wanted) ? 0 : 1;
  return all
    .filter(
      icon =>
        icon.title.toLowerCase().includes(wanted) || icon.slug.includes(wanted)
    )
    .sort(
      (a, b) => rank(a.title) - rank(b.title) || a.title.length - b.title.length
    )
    .slice(0, 12)
    .map(({ slug, title, path }) => ({ slug, title, path }));
}
