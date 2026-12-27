'use client';

import type { OwnerSection, SectionKey } from '@portfolio/contracts';
import { useQuery } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { getSections, hideSection, orderSections } from '@/lib/api';
import { touch } from '@/lib/utils';
import { SaveResult, useListChange } from './save';

const names: Record<SectionKey, string> = {
  'current-roles': 'Current Roles in full',
  'other-roles': 'Other roles',
  'personal-projects': 'Personal projects',
  skills: 'Skills',
  education: 'Education',
  achievements: 'Achievements',
};

type Saved = Awaited<ReturnType<typeof orderSections>>;

function useSectionChange<Value>(change: (value: Value) => Promise<Saved>) {
  return useListChange('sections', (saved: Saved) => saved.sections, change);
}

export function SectionsEditor() {
  const sections = useQuery({
    queryKey: ['sections'],
    queryFn: getSections,
    staleTime: Infinity,
  });
  const reorder = useSectionChange(orderSections);

  function move(from: number, to: number) {
    const keys = sections.data!.map(section => section.key);
    [keys[from], keys[to]] = [keys[to]!, keys[from]!];
    reorder.mutate(keys);
  }

  return (
    <section
      aria-labelledby="sections-title"
      className="flex w-full flex-col gap-4 border-t pt-4"
    >
      <h2 id="sections-title" className="font-medium">
        Sections
      </h2>
      <p className="text-sm text-muted-foreground">
        The order of the public page. The header and technology strip stay at
        the top.
      </p>
      {sections.isPending && <p className="text-muted-foreground">Loading…</p>}
      {sections.isError && (
        <p role="alert">
          The Sections could not be loaded. Reload to try again.
        </p>
      )}
      {sections.data && (
        <>
          <ul className="flex flex-col gap-4">
            {sections.data.map((section, index) => (
              <li key={section.key} aria-label={names[section.key]}>
                <SectionRow
                  section={section}
                  onUp={index > 0 ? () => move(index, index - 1) : undefined}
                  onDown={
                    index < sections.data.length - 1
                      ? () => move(index, index + 1)
                      : undefined
                  }
                  moving={reorder.isPending}
                />
              </li>
            ))}
          </ul>
          <SaveResult save={reorder} />
        </>
      )}
    </section>
  );
}

function SectionRow({
  section,
  onUp,
  onDown,
  moving,
}: {
  section: OwnerSection;
  onUp?: () => void;
  onDown?: () => void;
  moving: boolean;
}) {
  const hide = useSectionChange((hidden: boolean) =>
    hideSection(section.key, hidden)
  );
  const name = names[section.key];

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <span className="mr-auto">{name}</span>
        <Button
          variant="outline"
          size="lg"
          className={touch}
          aria-label={`Move ${name} up`}
          disabled={!onUp || moving}
          onClick={onUp}
        >
          Up
        </Button>
        <Button
          variant="outline"
          size="lg"
          className={touch}
          aria-label={`Move ${name} down`}
          disabled={!onDown || moving}
          onClick={onDown}
        >
          Down
        </Button>
      </div>
      <Label className="pointer-coarse:h-11">
        <Checkbox
          checked={section.hidden}
          disabled={hide.isPending}
          onCheckedChange={checked => hide.mutate(checked)}
        />
        Hidden from visitors
      </Label>
      <SaveResult save={hide} />
    </div>
  );
}
