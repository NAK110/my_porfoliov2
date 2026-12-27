import type { Technology } from '@portfolio/contracts';
import Image from 'next/image';

function TechIcon({ icon }: { icon: Technology['icon'] }) {
  if ('url' in icon) {
    return (
      // * Turned into a silhouette, so an uploaded logo follows the theme like the others.
      <Image
        src={icon.url}
        alt=""
        width={20}
        height={20}
        unoptimized
        /* * Lazy loading would leave a gap until the icon had already scrolled into view. */
        loading="eager"
        className="size-5 object-contain opacity-55 brightness-0 dark:invert"
      />
    );
  }
  if (!icon.path) return null;
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="size-5 fill-current">
      <path d={icon.path} />
    </svg>
  );
}

function Row({
  technologies,
  copy,
}: {
  technologies: Technology[];
  copy?: boolean;
}) {
  return (
    <ul
      aria-hidden={copy}
      className={`flex shrink-0 gap-8 pr-8 ${copy ? 'motion-reduce:hidden' : 'motion-reduce:shrink motion-reduce:flex-wrap motion-reduce:gap-y-3'}`}
    >
      {technologies.map(({ id, name, icon }) => (
        <li key={id} className="flex items-center gap-2 whitespace-nowrap">
          <TechIcon icon={icon} />
          {name}
        </li>
      ))}
    </ul>
  );
}

export function TechMarquee({ technologies }: { technologies: Technology[] }) {
  return (
    <div className="marquee relative text-sm text-muted-foreground">
      <div className="overflow-hidden mask-x-from-90% motion-reduce:mask-none">
        <div className="marquee-track flex w-max motion-reduce:w-full">
          <Row technologies={technologies} />
          <Row technologies={technologies} copy />
        </div>
      </div>
      {/* * A checkbox over the strip pauses it by tap or keyboard without client JavaScript. */}
      <input
        type="checkbox"
        aria-label="Pause skills scrolling"
        className="absolute -inset-y-3 inset-x-0 cursor-pointer appearance-none rounded-lg outline-none focus-visible:ring-3 focus-visible:ring-ring/50 motion-reduce:hidden"
      />
    </div>
  );
}
