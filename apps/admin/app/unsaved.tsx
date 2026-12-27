'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState, type ComponentProps } from 'react';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { touch } from '@/lib/utils';

// * One entry for each form on screen that holds changes.
const changed = new Set<symbol>();
// * Set by the dialog, which is how a link or a Back press reaches it.
let ask: (leave: () => void) => void = () => {};

// * False when something would be lost. The dialog then offers to carry on with `leave`.
export function mayLeave(leave: () => void) {
  if (changed.size === 0) return true;
  ask(() => {
    // * Already agreed, so what follows is not questioned again.
    changed.clear();
    leave();
  });
  return false;
}

export function UnsavedDialog() {
  const [leave, setLeave] = useState<() => void>();
  // * Kept apart from `leave`, so the words stay while the dialog closes.
  const [open, setOpen] = useState(false);

  useEffect(() => {
    ask = next => {
      setLeave(() => next);
      setOpen(true);
    };
  }, []);

  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Discard your unsaved changes?</AlertDialogTitle>
          <AlertDialogDescription>
            What you typed has not been saved.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel size="lg" className={touch}>
            Keep editing
          </AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            size="lg"
            className={touch}
            onClick={() => {
              setOpen(false);
              leave?.();
            }}
          >
            Discard
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

// * Next's way to stop a client-side navigation. Links with their own address use this.
export function PortalLink(
  props: ComponentProps<typeof Link> & { href: string }
) {
  const router = useRouter();

  return (
    <Link
      {...props}
      onNavigate={event => {
        if (!mayLeave(() => router.push(props.href))) event.preventDefault();
      }}
    />
  );
}

export function useUnsavedWarning(dirty: boolean) {
  useEffect(() => {
    if (!dirty) return;
    const form = Symbol();
    changed.add(form);

    // * Closing or reloading the tab. Only the browser's own question can stop that.
    const onUnload = (event: BeforeUnloadEvent) => event.preventDefault();
    // * The browser's Back and Forward, which no link sees. A browser without the Navigation API goes unasked.
    const onTraverse = (event: NavigateEvent) => {
      if (event.navigationType !== 'traverse' || !event.cancelable) return;
      const { key } = event.destination;
      if (!mayLeave(() => window.navigation.traverseTo(key))) {
        event.preventDefault();
      }
    };
    window.addEventListener('beforeunload', onUnload);
    window.navigation?.addEventListener('navigate', onTraverse);

    return () => {
      changed.delete(form);
      window.removeEventListener('beforeunload', onUnload);
      window.navigation?.removeEventListener('navigate', onTraverse);
    };
  }, [dirty]);
}
