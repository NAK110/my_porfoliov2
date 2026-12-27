'use client';

import Link from 'next/link';
import { useEffect, type ComponentProps } from 'react';

const question = 'Discard your unsaved changes?';
// * One entry for each form on screen that holds changes.
const changed = new Set<symbol>();

export const mayLeave = () => changed.size === 0 || window.confirm(question);

// * Next's way to stop a client-side navigation. Links with their own address use this.
export function PortalLink(props: ComponentProps<typeof Link>) {
  return (
    <Link
      {...props}
      onNavigate={event => {
        if (!mayLeave()) event.preventDefault();
      }}
    />
  );
}

export function useUnsavedWarning(dirty: boolean) {
  useEffect(() => {
    if (!dirty) return;
    const form = Symbol();
    changed.add(form);

    // * Closing or reloading the tab. The browser words this question itself.
    const onUnload = (event: BeforeUnloadEvent) => event.preventDefault();
    // * The browser's Back and Forward, which no link sees. A browser without the Navigation API goes unasked.
    const onTraverse = (event: NavigateEvent) => {
      if (
        event.navigationType === 'traverse' &&
        event.cancelable &&
        !mayLeave()
      ) {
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
