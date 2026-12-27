import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { useId, type ReactNode } from 'react';

// * The frame of one Portal page: its heading, its main action and its content.
export function PageSection({
  title,
  description,
  action,
  back,
  children,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
  // * The list that this page was opened from.
  back?: { href: string; label: string };
  children: ReactNode;
}) {
  const id = useId();

  return (
    <section aria-labelledby={id} className="flex w-full flex-col gap-4">
      {back && (
        <Link
          href={back.href}
          className="flex items-center gap-1 self-start text-sm text-muted-foreground hover:text-foreground pointer-coarse:py-3"
        >
          <ArrowLeft className="size-4" />
          {back.label}
        </Link>
      )}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 id={id} className="text-2xl font-semibold">
          {title}
        </h1>
        {action}
      </div>
      {description && (
        <p className="text-sm text-muted-foreground">{description}</p>
      )}
      {children}
    </section>
  );
}
