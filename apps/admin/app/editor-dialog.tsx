'use client';

import { useState, type ReactNode } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

// * Which Entry is in the dialog, and the last save that closed it.
export function useEditorDialog<Saved>() {
  // * The id of the Entry in the dialog, or `new`.
  const [open, setOpen] = useState<number | 'new'>();
  const [saved, setSaved] = useState<Saved>();

  return {
    open,
    // * Shown by the page, because the dialog is closed by then.
    saved,
    show(next: number | 'new') {
      setSaved(undefined);
      setOpen(next);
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
  return (
    <Dialog open={open} onOpenChange={next => !next && onClose()}>
      <DialogContent className="max-h-[85dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="pr-8">{title}</DialogTitle>
        </DialogHeader>
        {children}
      </DialogContent>
    </Dialog>
  );
}
