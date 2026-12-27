'use client';

import type { OwnerSection, SectionKey } from '@portfolio/contracts';
import { arrayMove } from '@dnd-kit/sortable';
import { useQuery } from '@tanstack/react-query';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { getSections, hideSection, orderSections } from '@/lib/api';
import { inOrder, SaveResult, useListChange } from './save';
import { SortableList, SortableRow } from './sortable';
import { PageSection } from './page-section';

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

  const shown = inOrder(sections.data ?? [], ({ key }) => key, reorder);

  return (
    <PageSection
      title="Sections"
      description="The order of the public page. The header and technology strip stay at the top."
    >
      {sections.isPending && <p className="text-muted-foreground">Loading…</p>}
      {sections.isError && (
        <p role="alert">
          The Sections could not be loaded. Reload to try again.
        </p>
      )}
      {sections.data && (
        <>
          <SortableList
            items={shown.map(({ key }) => ({ id: key, name: names[key] }))}
            onMove={(from, to) =>
              reorder.mutate(
                arrayMove(
                  shown.map(({ key }) => key),
                  from,
                  to
                )
              )
            }
          >
            <ul className="flex flex-col gap-2">
              {shown.map(section => (
                <SortableRow
                  key={section.key}
                  id={section.key}
                  name={names[section.key]}
                  disabled={reorder.isPending}
                >
                  {row => (
                    <li
                      ref={row.ref}
                      style={row.style}
                      aria-label={names[section.key]}
                      className="flex items-start gap-2 rounded-lg border bg-background p-2"
                    >
                      {row.handle}
                      <SectionRow section={section} />
                    </li>
                  )}
                </SortableRow>
              ))}
            </ul>
          </SortableList>
          <SaveResult save={reorder} />
        </>
      )}
    </PageSection>
  );
}

function SectionRow({ section }: { section: OwnerSection }) {
  const hide = useSectionChange((hidden: boolean) =>
    hideSection(section.key, hidden)
  );

  return (
    <div className="flex min-w-0 flex-1 flex-col gap-2 py-1">
      <span className="font-medium">{names[section.key]}</span>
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
