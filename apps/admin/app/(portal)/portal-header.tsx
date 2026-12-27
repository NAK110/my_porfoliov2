'use client';

import { CircleUser, Download, LogOut, Moon, Sun } from 'lucide-react';
import { useTheme } from 'next-themes';
import { Button, buttonVariants } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { SidebarTrigger } from '@/components/ui/sidebar';
import { exportUrl } from '@/lib/api';
import { cn } from '@/lib/utils';

const square = 'pointer-coarse:size-11';

export function PortalHeader({
  owner,
  onSignOut,
}: {
  owner?: string;
  onSignOut: () => void;
}) {
  const { resolvedTheme, setTheme } = useTheme();

  return (
    <header className="sticky top-0 z-10 flex h-14 items-center gap-1 border-b bg-background px-2 md:px-4">
      <SidebarTrigger className={cn('mr-auto', square)} />
      <a
        href={process.env.NEXT_PUBLIC_SITE_URL}
        target="_blank"
        className={cn(
          buttonVariants({ variant: 'ghost', size: 'lg' }),
          'pointer-coarse:h-11'
        )}
      >
        View site
      </a>
      <Button
        variant="ghost"
        size="icon-lg"
        className={square}
        aria-label="Toggle theme"
        onClick={() => setTheme(resolvedTheme === 'dark' ? 'light' : 'dark')}
      >
        {/* * Chosen by CSS, because the server does not know the theme. */}
        <Sun className="hidden dark:block" />
        <Moon className="dark:hidden" />
      </Button>
      {owner && (
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <Button
                variant="ghost"
                size="icon-lg"
                className={square}
                aria-label="Account menu"
              />
            }
          >
            <CircleUser />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuGroup>
              <DropdownMenuLabel>Signed in as {owner}</DropdownMenuLabel>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            {/* * A link, so the browser sends the session cookie and saves the file. */}
            <DropdownMenuItem
              className="pointer-coarse:py-3"
              render={<a href={exportUrl} download />}
            >
              <Download />
              Download all content
            </DropdownMenuItem>
            <DropdownMenuItem
              className="pointer-coarse:py-3"
              onClick={onSignOut}
            >
              <LogOut />
              Sign out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </header>
  );
}
