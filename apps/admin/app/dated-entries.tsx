'use client';

import { useForm } from '@tanstack/react-form';
import { useQuery } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { touch } from '@/lib/utils';
import { EditorDialog, useEditorDialog } from './editor-dialog';
import { EntryTable } from './entry-table';
import { monthLabel, MonthPicker } from './month-picker';
import { fieldErrorsOf, inOrder, SaveResult, useListChange } from './save';
import { PortalPage } from './portal-page';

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
  after?: (saved: Result) => void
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

  const dialog = useEditorDialog<Result>(reorder, remove);
  const chosen = entries.data?.find(entry => entry.id === dialog.open);

  return (
    <PortalPage
      title={kind.title}
      action={
        <Button
          type="button"
          size="lg"
          className={touch}
          disabled={!entries.data}
          onClick={() => dialog.show('new')}
        >
          Add {kind.noun}
        </Button>
      }
    >
      {entries.isPending && <p className="text-muted-foreground">Loading…</p>}
      {entries.isError && (
        <p role="alert">
          The {kind.title} Section could not be loaded. Reload to try again.
        </p>
      )}
      {entries.data && (
        <EntryTable
          entries={inOrder(entries.data, ({ id }) => id, reorder)}
          nameOf={entry => entry.title}
          columns={kind.fields
            .filter(({ name }) => name !== 'title' && name !== 'url')
            .map(({ name, label, type }) => ({
              label,
              cell: (entry: Entry) => {
                const value = kind.valuesOf(entry)[name] as string;
                return type === 'date' ? monthLabel(value) : value;
              },
            }))}
          edit={entry => () => dialog.show(entry.id)}
          order={{
            onOrder: ids => dialog.run(reorder, ids),
            pending: reorder.isPending,
          }}
          remove={{
            title: entry => `Delete ${entry.title}?`,
            onDelete: id => dialog.run(remove, id),
            pending: remove.isPending,
          }}
        />
      )}
      <SaveResult save={dialog.result} />
      <SaveResult save={reorder} />
      <SaveResult save={remove} />
      <EditorDialog
        open={dialog.open === 'new' || chosen !== undefined}
        title={chosen ? `Edit ${chosen.title}` : `New ${kind.noun}`}
        onClose={dialog.close}
      >
        {chosen ? (
          <ExistingEntry
            key={chosen.id}
            kind={kind}
            entry={chosen}
            onSaved={dialog.finish}
          />
        ) : (
          <NewEntry kind={kind} onSaved={dialog.finish} />
        )}
      </EditorDialog>
    </PortalPage>
  );
}

function ExistingEntry<
  Edit extends Values,
  Entry extends { id: number; title: string },
  Result extends Saved,
>({
  kind,
  entry,
  onSaved,
}: {
  kind: Kind<Edit, Entry, Result>;
  entry: Entry;
  onSaved: (saved: Result) => void;
}) {
  const save = useEntryChange(
    kind,
    (value: Edit) => kind.save(entry.id, value),
    onSaved
  );
  return (
    <EntryForm
      kind={kind}
      id={`${kind.id}-${entry.id}`}
      initial={kind.valuesOf(entry)}
      save={save}
      submitLabel="Save"
    />
  );
}

function NewEntry<
  Edit extends Values,
  Entry extends { id: number; title: string },
  Result extends Saved,
>({
  kind,
  onSaved,
}: {
  kind: Kind<Edit, Entry, Result>;
  onSaved: (saved: Result) => void;
}) {
  const add = useEntryChange(kind, kind.add, onSaved);
  return (
    <EntryForm
      kind={kind}
      id={`new-${kind.id}`}
      initial={kind.blank}
      save={add}
      submitLabel="Add"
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
}: {
  kind: Kind<Edit, Entry, Result>;
  id: string;
  initial: Edit;
  save: ReturnType<typeof useEntryChange<Edit, Entry, Result, Edit>>;
  submitLabel: string;
}) {
  // * Kept in one object, so the field names need no deep types from the form library.
  const form = useForm({
    defaultValues: { entry: initial as Values },
    onSubmit: ({ value }) => {
      save.mutate(value.entry as Edit);
    },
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
      <Button
        type="submit"
        size="lg"
        className={touch}
        disabled={save.isPending}
      >
        {save.isPending ? 'Saving…' : submitLabel}
      </Button>
    </form>
  );
}
