'use client';

import {
  type ContactLinkEdit,
  type OwnerContactLink,
} from '@portfolio/contracts';
import { useForm } from '@tanstack/react-form';
import { useQuery } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  addContactLink,
  deleteContactLink,
  getContactLinks,
  orderContactLinks,
  saveContactLink,
} from '@/lib/api';
import { touch } from '@/lib/utils';
import { EditorDialog, useEditorDialog } from './editor-dialog';
import { EntryTable } from './entry-table';
import { fieldErrorsOf, inOrder, SaveResult, useListChange } from './save';
import { PortalPage } from './portal-page';

const blank: ContactLinkEdit = { label: '', url: '', hidden: false };

function useContactLinkChange<Value>(
  change: (value: Value) => Promise<Saved>,
  after?: (saved: Saved) => void
) {
  return useListChange('contact-links', saved => saved.links, change, after);
}

type Saved = Awaited<ReturnType<typeof addContactLink>>;

export function ContactLinksEditor() {
  const links = useQuery({
    queryKey: ['contact-links'],
    queryFn: getContactLinks,
    staleTime: Infinity,
  });
  const reorder = useContactLinkChange(orderContactLinks);
  // * Held here, because a deleted link's row is gone before the result can be shown.
  const remove = useContactLinkChange(deleteContactLink);

  const dialog = useEditorDialog<Saved>(reorder, remove);
  const chosen = links.data?.find(link => link.id === dialog.open);

  return (
    <PortalPage
      title="Contact links"
      description="The résumé and email links come from the Profile."
      action={
        <Button
          type="button"
          size="lg"
          className={touch}
          disabled={!links.data}
          onClick={() => dialog.show('new')}
        >
          Add link
        </Button>
      }
    >
      {links.isPending && <p className="text-muted-foreground">Loading…</p>}
      {links.isError && (
        <p role="alert">
          The contact links could not be loaded. Reload to try again.
        </p>
      )}
      {links.data && (
        <EntryTable
          entries={inOrder(links.data, ({ id }) => id, reorder)}
          nameOf={link => link.label}
          columns={[{ label: 'Address', cell: link => link.url }]}
          edit={link => () => dialog.show(link.id)}
          order={{
            onOrder: ids => dialog.run(reorder, ids),
            pending: reorder.isPending,
          }}
          remove={{
            title: link => `Delete the ${link.label} link?`,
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
        title={chosen ? `Edit ${chosen.label}` : 'New contact link'}
        onClose={dialog.close}
      >
        {chosen ? (
          <ExistingLink key={chosen.id} link={chosen} onSaved={dialog.finish} />
        ) : (
          <NewLink onSaved={dialog.finish} />
        )}
      </EditorDialog>
    </PortalPage>
  );
}

function ExistingLink({
  link,
  onSaved,
}: {
  link: OwnerContactLink;
  onSaved: (saved: Saved) => void;
}) {
  const save = useContactLinkChange(
    (value: ContactLinkEdit) => saveContactLink(link.id, value),
    onSaved
  );
  return (
    <LinkForm
      id={`link-${link.id}`}
      initial={{ label: link.label, url: link.url, hidden: link.hidden }}
      save={save}
      submitLabel="Save"
    />
  );
}

function NewLink({ onSaved }: { onSaved: (saved: Saved) => void }) {
  const add = useContactLinkChange(addContactLink, onSaved);
  return (
    <LinkForm id="new-link" initial={blank} save={add} submitLabel="Add" />
  );
}

function LinkForm({
  id,
  initial,
  save,
  submitLabel,
}: {
  id: string;
  initial: ContactLinkEdit;
  save: ReturnType<typeof useContactLinkChange<ContactLinkEdit>>;
  submitLabel: string;
}) {
  const form = useForm({
    defaultValues: initial,
    onSubmit: ({ value }) => {
      save.mutate(value);
    },
    listeners: { onChange: () => save.reset() },
  });
  const errors = fieldErrorsOf(save.error);
  const names = { label: 'Label', url: 'Address' } as const;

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
        {(['label', 'url'] as const).map(name => (
          <form.Field key={name} name={name}>
            {field => (
              <div className="flex flex-col gap-2">
                <Label htmlFor={`${id}-${name}`}>{names[name]}</Label>
                <Input
                  id={`${id}-${name}`}
                  type={name === 'url' ? 'url' : 'text'}
                  value={field.state.value}
                  onBlur={field.handleBlur}
                  onChange={event => field.handleChange(event.target.value)}
                  className={touch}
                  aria-invalid={Boolean(errors[name])}
                  aria-describedby={
                    errors[name] ? `${id}-${name}-error` : undefined
                  }
                />
                {errors[name] && (
                  <p
                    id={`${id}-${name}-error`}
                    className="text-sm text-destructive"
                  >
                    {errors[name]}
                  </p>
                )}
              </div>
            )}
          </form.Field>
        ))}
        <form.Field name="hidden">
          {field => (
            <Label className="pointer-coarse:h-11">
              <Checkbox
                checked={field.state.value}
                onCheckedChange={checked => field.handleChange(checked)}
              />
              Hidden from visitors
            </Label>
          )}
        </form.Field>
      </fieldset>
      <SaveResult
        save={save}
        wrongLabels={Object.entries(names)
          .filter(([name]) => errors[name])
          .map(([, label]) => label)}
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
