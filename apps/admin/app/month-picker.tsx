'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Calendar } from '@/components/ui/calendar';
import { Label } from '@/components/ui/label';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { cn, touch } from '@/lib/utils';

// * Built from local parts: parsing "YYYY-MM" reads it as UTC, which is the month before west of Greenwich.
function dateOf(month: string) {
  const [year, number] = month.split('-').map(Number);
  return new Date(year!, number! - 1);
}

const monthOf = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;

const earliest = new Date(2000, 0);
const latest = new Date(new Date().getFullYear() + 1, 11);

// * A month as YYYY-MM, chosen on a calendar. An empty string is no month.
export function MonthPicker({
  id,
  label,
  value,
  onChange,
  clearable = false,
  error,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  clearable?: boolean;
  error?: string;
}) {
  const [open, setOpen] = useState(false);
  const selected = value ? dateOf(value) : undefined;

  return (
    <div className="flex flex-col gap-2">
      <Label id={`${id}-label`} htmlFor={id}>
        {label}
      </Label>
      <div className="flex gap-2">
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger
            render={
              <Button
                id={id}
                type="button"
                variant="outline"
                size="lg"
                className={cn('flex-1 justify-start', touch)}
                aria-labelledby={`${id}-label ${id}`}
                aria-invalid={Boolean(error)}
                aria-describedby={error ? `${id}-error` : undefined}
              />
            }
          >
            {selected
              ? selected.toLocaleDateString('en-US', {
                  month: 'short',
                  year: 'numeric',
                })
              : 'Pick a month'}
          </PopoverTrigger>
          <PopoverContent className="w-auto p-0" align="start">
            <Calendar
              mode="single"
              captionLayout="dropdown"
              startMonth={earliest}
              endMonth={latest}
              defaultMonth={selected}
              selected={selected}
              onSelect={(_selected, day) => {
                onChange(monthOf(day));
                setOpen(false);
              }}
            />
            <p className="px-3 pb-2 text-xs text-muted-foreground">
              Pick any day. Only the month is kept.
            </p>
          </PopoverContent>
        </Popover>
        {clearable && value && (
          <Button
            type="button"
            variant="ghost"
            size="lg"
            className={touch}
            aria-label={`Clear ${label}`}
            onClick={() => onChange('')}
          >
            Clear
          </Button>
        )}
      </div>
      {error && (
        <p id={`${id}-error`} className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
