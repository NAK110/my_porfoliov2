'use client';

import { arrayMove } from '@dnd-kit/sortable';
import { useState, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { touch } from '@/lib/utils';
import { SortableList, SortableRow } from './sortable';

// * A list that is saved with the rest of its form. A row has no id until then, so it is named by its place.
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
  // * One key for each row, moved and removed along with it.
  const [keys, setKeys] = useState<number[]>(() =>
    rows.map((_, index) => index)
  );
  if (keys.length !== rows.length) {
    const next = Math.max(-1, ...keys) + 1;
    // * Rows are added at the end, and a reset may leave fewer.
    setKeys(rows.map((_, index) => keys[index] ?? next + index - keys.length));
  }
  const items = rows.map((_, index) => ({
    id: `${noun}-${keys[index]}`,
    name: `${noun} ${index + 1}`,
  }));
  const title = noun === 'point' ? 'Point' : 'Link';

  return (
    <SortableList
      items={items}
      onMove={(from, to) => {
        setKeys(arrayMove(keys, from, to));
        onChange(arrayMove(rows, from, to));
      }}
    >
      <ol className="flex w-full flex-col gap-3">
        {rows.map((row, index) => (
          <SortableRow key={items[index]!.id} {...items[index]!}>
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
                    onClick={() => {
                      setKeys(keys.filter((_key, other) => other !== index));
                      onChange(rows.filter((_row, other) => other !== index));
                    }}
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
