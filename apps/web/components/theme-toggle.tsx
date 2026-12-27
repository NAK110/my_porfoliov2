'use client';

import { Moon, Sun } from 'lucide-react';
import { Button } from '@/components/ui/button';

export function ThemeToggle() {
  const toggle = () => {
    const dark = document.documentElement.classList.toggle('dark');
    try {
      localStorage.setItem('theme', dark ? 'dark' : 'light');
    } catch {
      // * Storage can be blocked. The theme still switches for this visit.
    }
  };

  return (
    <Button
      variant="ghost"
      size="icon"
      className="absolute top-3 right-3 pointer-coarse:size-11"
      aria-label="Toggle theme"
      onClick={toggle}
    >
      <Sun className="hidden dark:block" />
      <Moon className="dark:hidden" />
    </Button>
  );
}
