'use client';

import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type UniqueIdentifier,
} from '@dnd-kit/core';
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { GripVertical } from 'lucide-react';
import type { CSSProperties, ReactNode } from 'react';
import { Button } from '@/components/ui/button';

type Item = { id: UniqueIdentifier; name: string };

// * Rows that are reordered by their handles. It adds no element, so it may wrap a table.
export function SortableList({
  items,
  onMove,
  children,
}: {
  items: Item[];
  onMove: (from: number, to: number) => void;
  children: ReactNode;
}) {
  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );
  const at = (id: UniqueIdentifier) => items.findIndex(item => item.id === id);
  // * Said aloud by screen readers, which would otherwise hear the ids.
  const say = (verb: string, active: UniqueIdentifier, over?: number) =>
    `${items[at(active)]?.name} ${verb} position ${(over ?? at(active)) + 1} of ${items.length}.`;

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      accessibility={{
        announcements: {
          onDragStart: ({ active }) =>
            `Picked up ${items[at(active.id)]?.name}.`,
          // * Also said for the row's own place, so a screen reader hears where it starts.
          onDragOver: ({ active, over }) =>
            over ? say('is at', active.id, at(over.id)) : undefined,
          onDragEnd: ({ active, over }) =>
            say('dropped at', active.id, over ? at(over.id) : undefined),
          onDragCancel: ({ active }) => say('stayed at', active.id),
        },
      }}
      onDragEnd={({ active, over }) => {
        if (over && over.id !== active.id) onMove(at(active.id), at(over.id));
      }}
    >
      <SortableContext
        items={items.map(item => item.id)}
        strategy={verticalListSortingStrategy}
      >
        {children}
      </SortableContext>
    </DndContext>
  );
}

export type RowSorting = {
  ref: (element: HTMLElement | null) => void;
  style: CSSProperties;
  handle: ReactNode;
};

export function SortableRow({
  id,
  name,
  disabled = false,
  children,
}: Item & {
  disabled?: boolean;
  children: (row: RowSorting) => ReactNode;
}) {
  const sortable = useSortable({ id, disabled });
  const style: CSSProperties = {
    // * Up and down only, and never stretched to another row's height.
    transform: CSS.Translate.toString(
      sortable.transform && { ...sortable.transform, x: 0 }
    ),
    transition: sortable.transition,
    ...(sortable.isDragging && { position: 'relative', zIndex: 1 }),
  };

  return children({
    ref: sortable.setNodeRef,
    style,
    handle: (
      <Button
        ref={sortable.setActivatorNodeRef}
        type="button"
        variant="ghost"
        size="icon-lg"
        // * A finger on the handle drags the row instead of scrolling the page.
        className="cursor-grab touch-none pointer-coarse:size-11"
        aria-label={`Reorder ${name}`}
        {...sortable.attributes}
        {...sortable.listeners}
      >
        <GripVertical />
      </Button>
    ),
  });
}
