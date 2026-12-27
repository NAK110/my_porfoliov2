'use client';

import { useForm } from '@tanstack/react-form';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { swapped, touch } from '@/lib/utils';
import { ConfirmDelete } from './confirm-delete';
import { MonthPicker } from './month-picker';
import { fieldErrorsOf, SaveResult, useListChange } from './save';

// * Education and Achievements differ only in their fields, so one editor serves both.
type Values = { title: string; hidden: boolean };

type Field<Edit> = {
  name: Exclude<keyof Edit, 'hidden'> & string;
  label: string;
  type: 'text' | 'url' | 'date';
  clearable?: boolean;
};

type Saved = { refreshed: boolean };

export type Kind<
  Edit extends Values,
  Entry extends { id: number; title: string },
  Result extends Saved,
> = {
  id: string;
  title: string;
  // * One Entry, as named in buttons: "Add Achievement".
  noun: string;
  fields: Field<Edit>[];
  blank: Edit;
  valuesOf: (entry: Entry) => Edit;
  parse: (value: Edit) => Edit;
  get: () => Promise<Entry[]>;
  add: (value: Edit) => Promise<Result>;
  save: (id: number, value: Edit) => Promise<Result>;
  remove: (id: number) => Promise<Result>;
  order: (ids: number[]) => Promise<Result>;
  list: (saved: Result) => Entry[];
};

function useEntryChange<
  Edit extends Values,
  Entry extends { id: number; title: string },
  Result extends Saved,
  Value,
>(
  kind: Kind<Edit, Entry, Result>,
  change: (value: Value) => Promise<Result>,
  after?: () => void
) {
  return useListChange(kind.id, kind.list, change, after);
}

export function DatedEntries<
  Edit extends Values,
  Entry extends { id: number; title: string; hidden: boolean },
  Result extends Saved,
>({ kind }: { kind: Kind<Edit, Entry, Result> }) {
  const entries = useQuery({
    queryKey: [kind.id],
    queryFn: kind.get,
    staleTime: Infinity,
  });
  const reorder = useEntryChange(kind, kind.order);
  // * Held here, because a deleted Entry's row is gone before the result can be shown.
  const remove = useEntryChange(kind, kind.remove);

  function move(from: number, to: number) {
    const ids = entries.data!.map(item => item.id);
    reorder.mutate(swapped(ids, from, to));
  }

  return (
    <section
      aria-labelledby={`${kind.id}-title`}
      className="flex w-full flex-col gap-4 border-t pt-4"
    >
      <h2 id={`${kind.id}-title`} className="font-medium">
        {kind.title}
      </h2>
      {entries.isPending && <p className="text-muted-foreground">Loading…</p>}
      {entries.isError && (
        <p role="alert">
          The {kind.title} Section could not be loaded. Reload to try again.
        </p>
      )}
      {entries.data && (
        <>
          <ul className="flex flex-col">
            {entries.data.map((entry, index) => (
              <li key={entry.id} aria-label={entry.title}>
                <details>
                  <summary className="cursor-pointer py-1 pointer-coarse:py-3">
                    {entry.title}
                    {entry.hidden && ' (hidden)'}
                  </summary>
                  <div className="py-3">
                    <ExistingEntry kind={kind} entry={entry}>
                      <Button
                        type="button"
                        variant="outline"
                        size="lg"
                        className={touch}
                        aria-label={`Move ${entry.title} up`}
                        disabled={index === 0 || reorder.isPending}
                        onClick={() => move(index, index - 1)}
                      >
                        Up
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="lg"
                        className={touch}
                        aria-label={`Move ${entry.title} down`}
                        disabled={
                          index === entries.data.length - 1 || reorder.isPending
                        }
                        onClick={() => move(index, index + 1)}
                      >
                        Down
                      </Button>
                      <ConfirmDelete
                        name={entry.title}
                        title={`Delete ${entry.title}?`}
                        onDelete={() => remove.mutate(entry.id)}
                        disabled={remove.isPending}
                      />
                    </ExistingEntry>
                  </div>
                </details>
              </li>
            ))}
          </ul>
          <SaveResult save={reorder} />
          <SaveResult save={remove} />
          <h3 className="text-sm font-medium">New {kind.noun}</h3>
          <NewEntry kind={kind} />
        </>
      )}
    </section>
  );
}

function ExistingEntry<
  Edit extends Values,
  Entry extends { id: number; title: string },
  Result extends Saved,
>({
  kind,
  entry,
  children,
}: {
  kind: Kind<Edit, Entry, Result>;
  entry: Entry;
  children: React.ReactNode;
}) {
  const save = useEntryChange(kind, (value: Edit) =>
    kind.save(entry.id, value)
  );
  return (
    <EntryForm
      kind={kind}
      id={`${kind.id}-${entry.id}`}
      initial={kind.valuesOf(entry)}
      save={save}
      submitLabel="Save"
    >
      {children}
    </EntryForm>
  );
}

function NewEntry<
  Edit extends Values,
  Entry extends { id: number; title: string },
  Result extends Saved,
>({ kind }: { kind: Kind<Edit, Entry, Result> }) {
  // * Remounted after each add, which empties the form and keeps the message.
  const [added, setAdded] = useState(0);
  const add = useEntryChange(kind, kind.add, () =>
    setAdded(count => count + 1)
  );
  return (
    <EntryForm
      key={added}
      kind={kind}
      id={`new-${kind.id}`}
      initial={kind.blank}
      save={add}
      submitLabel={`Add ${kind.noun}`}
    />
  );
}

function EntryForm<
  Edit extends Values,
  Entry extends { id: number; title: string },
  Result extends Saved,
>({
  kind,
  id,
  initial,
  save,
  submitLabel,
  children,
}: {
  kind: Kind<Edit, Entry, Result>;
  id: string;
  initial: Edit;
  save: ReturnType<typeof useEntryChange<Edit, Entry, Result, Edit>>;
  submitLabel: string;
  children?: React.ReactNode;
}) {
  // * Kept in one object, so the field names need no deep types from the form library.
  const form = useForm({
    defaultValues: { entry: initial as Values },
    onSubmit: ({ value }) =>
      save.mutate(value.entry as Edit, {
        // * Shows the values as stored, which the API has trimmed.
        onSuccess: () => form.reset({ entry: kind.parse(value.entry as Edit) }),
      }),
    listeners: { onChange: () => save.reset() },
  });
  const errors = fieldErrorsOf(save.error);

  return (
    <form
      noValidate
      className="flex flex-col gap-3"
      onSubmit={event => {
        event.preventDefault();
        void form.handleSubmit();
      }}
    >
      <fieldset disabled={save.isPending} className="contents">
        <form.Field name="entry">
          {field => {
            const values = field.state.value as Record<string, unknown>;
            const change = (name: string, value: unknown) =>
              field.handleChange({ ...field.state.value, [name]: value });
            return (
              <>
                {kind.fields.map(({ name, label, type, clearable }) => {
                  const inputId = `${id}-${name}`;
                  const value = values[name] as string;
                  if (type === 'date') {
                    return (
                      <MonthPicker
                        key={name}
                        id={inputId}
                        label={label}
                        value={value}
                        onChange={next => change(name, next)}
                        allowYear
                        clearable={clearable}
                        error={errors[name]}
                      />
                    );
                  }
                  return (
                    <div key={name} className="flex flex-col gap-2">
                      <Label htmlFor={inputId}>{label}</Label>
                      <Input
                        id={inputId}
                        type={type}
                        value={value}
                        onBlur={field.handleBlur}
                        onChange={event => change(name, event.target.value)}
                        className={touch}
                        aria-invalid={Boolean(errors[name])}
                        aria-describedby={
                          errors[name] ? `${inputId}-error` : undefined
                        }
                      />
                      {errors[name] && (
                        <p
                          id={`${inputId}-error`}
                          className="text-sm text-destructive"
                        >
                          {errors[name]}
                        </p>
                      )}
                    </div>
                  );
                })}
                <Label className="pointer-coarse:h-11">
                  <Checkbox
                    checked={field.state.value.hidden}
                    onCheckedChange={checked => change('hidden', checked)}
                  />
                  Hidden from visitors
                </Label>
              </>
            );
          }}
        </form.Field>
      </fieldset>
      <SaveResult
        save={save}
        wrongLabels={kind.fields
          .filter(({ name }) => errors[name])
          .map(({ label }) => label)}
      />
      <div className="flex flex-wrap gap-2">
        <Button
          type="submit"
          size="lg"
          className={touch}
          disabled={save.isPending}
        >
          {save.isPending ? 'Saving…' : submitLabel}
        </Button>
        {children}
      </div>
    </form>
  );
}
