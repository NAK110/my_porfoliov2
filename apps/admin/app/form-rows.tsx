'use client';

import { arrayMove } from '@dnd-kit/sortable';
import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { touch } from '@/lib/utils';
import { SortableList, SortableRow } from './sortable';

// * A list that is saved with the rest of its form. A row has no id until then, so it is known by its place.
export function FormRows<Row>({
  noun,
  rows,
  onChange,
  children,
}: {
  noun: 'point' | 'link';
  rows: Row[];
  onChange: (rows: Row[]) => void;
  children: (row: Row, index: number) => ReactNode;
}) {
  const items = rows.map((_, index) => ({
    id: `${noun}-${index}`,
    name: `${noun} ${index + 1}`,
  }));
  const title = noun === 'point' ? 'Point' : 'Link';

  return (
    <SortableList
      items={items}
      onMove={(from, to) => onChange(arrayMove(rows, from, to))}
    >
      <ol className="flex w-full flex-col gap-3">
        {rows.map((row, index) => (
          <SortableRow key={index} {...items[index]!}>
            {sortable => (
              <li
                ref={sortable.ref}
                style={sortable.style}
                aria-label={`${title} ${index + 1}`}
                className="flex items-start gap-2 rounded-lg border bg-background p-2"
              >
                {sortable.handle}
                <div className="flex min-w-0 flex-1 flex-col gap-2">
                  {children(row, index)}
                  <Button
                    type="button"
                    variant="outline"
                    size="lg"
                    className={`self-start ${touch}`}
                    aria-label={`Remove ${noun} ${index + 1}`}
                    onClick={() =>
                      onChange(rows.filter((_row, other) => other !== index))
                    }
                  >
                    Remove
                  </Button>
                </div>
              </li>
            )}
          </SortableRow>
        ))}
      </ol>
    </SortableList>
  );
}
