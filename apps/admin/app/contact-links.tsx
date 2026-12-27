'use client';

import {
  contactLinkEditSchema,
  type ContactLinkEdit,
  type OwnerContactLink,
} from '@portfolio/contracts';
import { useForm } from '@tanstack/react-form';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  ApiError,
  addContactLink,
  deleteContactLink,
  getContactLinks,
  orderContactLinks,
  saveContactLink,
} from '@/lib/api';
import { fieldErrorsOf, SaveResult, useSave } from './save';

type Saved = Awaited<ReturnType<typeof addContactLink>>;

const blank: ContactLinkEdit = { label: '', url: '', hidden: false };
const touch = 'pointer-coarse:h-11';

function useContactLinkChange<Value>(
  change: (value: Value) => Promise<Saved>,
  after?: (saved: Saved) => void
) {
  const queryClient = useQueryClient();
  return useSave({
    mutationFn: change,
    onSuccess: saved => {
      queryClient.setQueryData(['contact-links'], saved.links);
      after?.(saved);
    },
    // * The list has changed elsewhere, so it is fetched again before another try.
    onSettled: (_saved, error) => {
      if (!(error instanceof ApiError)) return;
      const stale =
        error.status === 404 ||
        (error.status === 400 && Object.keys(error.fields).length === 0);
      if (stale) {
        void queryClient.invalidateQueries({ queryKey: ['contact-links'] });
      }
    },
  });
}

export function ContactLinksEditor() {
  const links = useQuery({
    queryKey: ['contact-links'],
    queryFn: getContactLinks,
    staleTime: Infinity,
  });
  const reorder = useContactLinkChange(orderContactLinks);
  // * Held here, because a deleted link's row is gone before the result can be shown.
  const remove = useContactLinkChange(deleteContactLink);

  function move(from: number, to: number) {
    const ids = links.data!.map(link => link.id);
    [ids[from], ids[to]] = [ids[to]!, ids[from]!];
    reorder.mutate(ids);
  }

  return (
    <section
      aria-labelledby="links-title"
      className="flex w-full flex-col gap-4 border-t pt-4"
    >
      <h2 id="links-title" className="font-medium">
        Contact links
      </h2>
      <p className="text-sm text-muted-foreground">
        The résumé and email links come from the Profile.
      </p>
      {links.isPending && <p className="text-muted-foreground">Loading…</p>}
      {links.isError && (
        <p role="alert">
          The contact links could not be loaded. Reload to try again.
        </p>
      )}
      {links.data && (
        <>
          <ul className="flex flex-col gap-6">
            {links.data.map((link, index) => (
              <li key={link.id} aria-label={link.label}>
                <ExistingLink
                  link={link}
                  onUp={index > 0 ? () => move(index, index - 1) : undefined}
                  onDown={
                    index < links.data.length - 1
                      ? () => move(index, index + 1)
                      : undefined
                  }
                  moving={reorder.isPending}
                  onDelete={() => remove.mutate(link.id)}
                  deleting={remove.isPending}
                />
              </li>
            ))}
          </ul>
          <SaveResult save={reorder} />
          <SaveResult save={remove} />
          <h3 className="text-sm font-medium">New link</h3>
          <NewLink />
        </>
      )}
    </section>
  );
}

function ExistingLink({
  link,
  onUp,
  onDown,
  moving,
  onDelete,
  deleting,
}: {
  link: OwnerContactLink;
  onUp?: () => void;
  onDown?: () => void;
  moving: boolean;
  onDelete: () => void;
  deleting: boolean;
}) {
  const save = useContactLinkChange((value: ContactLinkEdit) =>
    saveContactLink(link.id, value)
  );
  return (
    <LinkForm
      id={`link-${link.id}`}
      initial={{ label: link.label, url: link.url, hidden: link.hidden }}
      save={save}
      submitLabel="Save"
    >
      <Button
        type="button"
        variant="outline"
        size="lg"
        className={touch}
        aria-label={`Move ${link.label} up`}
        disabled={!onUp || moving}
        onClick={onUp}
      >
        Up
      </Button>
      <Button
        type="button"
        variant="outline"
        size="lg"
        className={touch}
        aria-label={`Move ${link.label} down`}
        disabled={!onDown || moving}
        onClick={onDown}
      >
        Down
      </Button>
      <DeleteLink label={link.label} onDelete={onDelete} disabled={deleting} />
    </LinkForm>
  );
}

function DeleteLink({
  label,
  onDelete,
  disabled,
}: {
  label: string;
  onDelete: () => void;
  disabled: boolean;
}) {
  // * Controlled, because the action button does not close the dialog by itself.
  const [open, setOpen] = useState(false);

  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      <AlertDialogTrigger
        disabled={disabled}
        render={
          <Button
            type="button"
            variant="destructive"
            size="lg"
            className={touch}
            aria-label={`Delete ${label}`}
          />
        }
      >
        Delete
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete the {label} link?</AlertDialogTitle>
          <AlertDialogDescription>
            It is removed from the public site and cannot be brought back.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel size="lg" className={touch}>
            Cancel
          </AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            size="lg"
            className={touch}
            onClick={() => {
              setOpen(false);
              onDelete();
            }}
          >
            Delete
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

function NewLink() {
  // * Remounted after each add, which empties the form and keeps the message.
  const [added, setAdded] = useState(0);
  const add = useContactLinkChange(addContactLink, () =>
    setAdded(count => count + 1)
  );
  return (
    <LinkForm
      key={added}
      id="new-link"
      initial={blank}
      save={add}
      submitLabel="Add link"
    />
  );
}

function LinkForm({
  id,
  initial,
  save,
  submitLabel,
  children,
}: {
  id: string;
  initial: ContactLinkEdit;
  save: ReturnType<typeof useContactLinkChange<ContactLinkEdit>>;
  submitLabel: string;
  children?: React.ReactNode;
}) {
  const form = useForm({
    defaultValues: initial,
    onSubmit: ({ value }) =>
      save.mutate(value, {
        // * Shows the values as stored, which the API has trimmed.
        onSuccess: () => form.reset(contactLinkEditSchema.parse(value)),
      }),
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
