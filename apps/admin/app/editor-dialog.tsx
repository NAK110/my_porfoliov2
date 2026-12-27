'use client';

import { useIsMutating } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

type Change<Value> = { mutate: (value: Value) => void; reset: () => void };

// * Which Entry is in the dialog, and the last save that closed it.
export function useEditorDialog<Saved>(
  // * The page's other changes, so that one result is shown at a time.
  ...others: { reset: () => void }[]
) {
  // * The id of the Entry in the dialog, or `new`.
  const [open, setOpen] = useState<number | 'new'>();
  const [saved, setSaved] = useState<Saved>();

  function clear() {
    setSaved(undefined);
    others.forEach(other => other.reset());
  }

  return {
    open,
    // * Shown by the page, because the dialog is closed by then.
    result: { error: null, data: saved },
    show(next: number | 'new') {
      clear();
      setOpen(next);
    },
    run<Value>(change: Change<Value>, value: Value) {
      clear();
      change.mutate(value);
    },
    finish(result: Saved) {
      setOpen(undefined);
      setSaved(result);
    },
    close: () => setOpen(undefined),
  };
}

export function EditorDialog({
  open,
  title,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const saving = useIsMutating() > 0;

  return (
    <Dialog
      open={open}
      onOpenChange={(next, details) => {
        if (next) return;
        const { target } = details.event;
        // * While a row is being dragged, Escape cancels the drag and nothing else.
        const dragging =
          details.reason === 'escape-key' &&
          target instanceof Element &&
          target.matches(
            '[aria-roledescription="sortable"][aria-pressed="true"]'
          );
        if (dragging) {
          details.cancel();
          details.allowPropagation();
          return;
        }
        // ! Closed while saving, a rejection would go unseen and a late success would close the next dialog.
        if (saving) details.cancel();
        else onClose();
      }}
    >
      <DialogContent className="max-h-[85dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="pr-8">{title}</DialogTitle>
        </DialogHeader>
        {children}
      </DialogContent>
    </Dialog>
  );
}
