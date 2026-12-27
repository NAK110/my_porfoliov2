'use client';

import { arrayMove } from '@dnd-kit/sortable';
import { Pencil } from 'lucide-react';
import type { ReactNode } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button, buttonVariants } from '@/components/ui/button';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { cn } from '@/lib/utils';
import { ConfirmDelete } from './confirm-delete';
import { SortableList, SortableRow, type RowSorting } from './sortable';
import { PortalLink } from './unsaved';

type Entry = { id: number; hidden?: boolean };

export type Column<Item> = {
  label: string;
  cell: (entry: Item) => ReactNode;
};

const action = 'pointer-coarse:size-11';
// * Left off narrow screens, where the name, the hidden state and the actions are enough.
const wideScreenCell = 'hidden max-w-64 truncate md:table-cell';

export function EntryTable<Item extends Entry>({
  entries,
  nameOf,
  columns,
  edit,
  order,
  remove,
}: {
  entries: Item[];
  nameOf: (entry: Item) => string;
  columns: Column<Item>[];
  // * An address for Entries with their own page, or what opens their dialog.
  edit: (entry: Item) => string | (() => void);
  order?: { onOrder: (ids: number[]) => void; pending: boolean };
  remove: {
    title: (entry: Item) => string;
    onDelete: (id: number) => void;
    pending: boolean;
    blocked?: (entry: Item) => boolean;
  };
}) {
  if (entries.length === 0) {
    return <p className="text-sm text-muted-foreground">Nothing here yet.</p>;
  }

  const row = (entry: Item, sortable?: RowSorting) => {
    const name = nameOf(entry);
    const target = edit(entry);
    return (
      <TableRow
        key={entry.id}
        ref={sortable?.ref}
        style={sortable?.style}
        aria-label={name}
        className="bg-background"
      >
        {sortable && <TableCell className="w-0">{sortable.handle}</TableCell>}
        <TableCell className="min-w-0 whitespace-normal">
          <span className="mr-2 font-medium break-words">{name}</span>
          {entry.hidden && <Badge variant="secondary">Hidden</Badge>}
        </TableCell>
        {columns.map(column => (
          <TableCell key={column.label} className={wideScreenCell}>
            {column.cell(entry)}
          </TableCell>
        ))}
        <TableCell className="w-0">
          <div className="flex justify-end gap-1">
            {typeof target === 'string' ? (
              <PortalLink
                href={target}
                aria-label={`Edit ${name}`}
                className={cn(
                  buttonVariants({ variant: 'ghost', size: 'icon-lg' }),
                  action
                )}
              >
                <Pencil />
              </PortalLink>
            ) : (
              <Button
                type="button"
                variant="ghost"
                size="icon-lg"
                className={action}
                aria-label={`Edit ${name}`}
                onClick={target}
              >
                <Pencil />
              </Button>
            )}
            <ConfirmDelete
              name={name}
              title={remove.title(entry)}
              onDelete={() => remove.onDelete(entry.id)}
              disabled={remove.pending || !!remove.blocked?.(entry)}
            />
          </div>
        </TableCell>
      </TableRow>
    );
  };

  const table = (
    <Table>
      <TableHeader>
        <TableRow>
          {order && (
            <TableHead>
              <span className="sr-only">Order</span>
            </TableHead>
          )}
          <TableHead>Name</TableHead>
          {columns.map(column => (
            <TableHead key={column.label} className={wideScreenCell}>
              {column.label}
            </TableHead>
          ))}
          <TableHead>
            <span className="sr-only">Actions</span>
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {entries.map(entry =>
          order ? (
            <SortableRow
              key={entry.id}
              id={entry.id}
              name={nameOf(entry)}
              disabled={order.pending}
            >
              {sortable => row(entry, sortable)}
            </SortableRow>
          ) : (
            row(entry)
          )
        )}
      </TableBody>
    </Table>
  );

  if (!order) return table;

  return (
    <SortableList
      items={entries.map(entry => ({ id: entry.id, name: nameOf(entry) }))}
      onMove={(from, to) =>
        order.onOrder(
          arrayMove(
            entries.map(entry => entry.id),
            from,
            to
          )
        )
      }
    >
      {table}
    </SortableList>
  );
}
