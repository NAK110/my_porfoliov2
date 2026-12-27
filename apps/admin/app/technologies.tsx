'use client';

import {
  maxUploadMegabytes,
  type Icon,
  type OwnerTechnology,
} from '@portfolio/contracts';
import { useForm, useStore } from '@tanstack/react-form';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  addTechnology,
  deleteTechnology,
  getTechnologies,
  saveTechnology,
  searchSimpleIcons,
  type TechnologyInput,
} from '@/lib/api';
import { cn, touch } from '@/lib/utils';
import { ConfirmDelete } from './confirm-delete';
import { fieldErrorsOf, SaveResult, useListChange } from './save';

type Saved = Awaited<ReturnType<typeof addTechnology>>;

function useTechnologyChange<Value>(
  change: (value: Value) => Promise<Saved>,
  after?: (saved: Saved) => void
) {
  return useListChange(
    'technologies',
    saved => saved.technologies,
    change,
    after
  );
}

export const useTechnologies = () =>
  useQuery({
    queryKey: ['technologies'],
    queryFn: getTechnologies,
    staleTime: Infinity,
  });

export function TechnologiesEditor() {
  const technologies = useTechnologies();
  // * The id of the technology in the dialog, or `new`.
  const [open, setOpen] = useState<number | 'new'>();
  const [saved, setSaved] = useState<Saved>();
  // * Held here, because the dialog is closed before the result can be shown.
  const remove = useTechnologyChange(deleteTechnology);
  const chosen = technologies.data?.find(technology => technology.id === open);

  function show(next: number | 'new') {
    setSaved(undefined);
    remove.reset();
    setOpen(next);
  }

  function finish(result: Saved) {
    setOpen(undefined);
    setSaved(result);
  }

  return (
    <section
      aria-labelledby="technologies-title"
      className="flex w-full flex-col gap-4 border-t pt-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="technologies-title" className="font-medium">
          Technologies
        </h2>
        <Button
          type="button"
          size="lg"
          className={touch}
          disabled={!technologies.data}
          onClick={() => show('new')}
        >
          Add technology
        </Button>
      </div>
      {technologies.isPending && (
        <p className="text-muted-foreground">Loading…</p>
      )}
      {technologies.isError && (
        <p role="alert">
          The technologies could not be loaded. Reload to try again.
        </p>
      )}
      <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {technologies.data?.map(technology => (
          <li key={technology.id} aria-label={technology.name}>
            <Button
              type="button"
              variant="outline"
              size="lg"
              className={cn('w-full justify-start', touch)}
              onClick={() => show(technology.id)}
            >
              <IconPreview icon={technology.icon} />
              <span className="truncate">{technology.name}</span>
            </Button>
          </li>
        ))}
      </ul>
      <SaveResult save={{ error: null, data: saved }} />
      <SaveResult save={remove} />
      <Dialog
        open={open === 'new' || chosen !== undefined}
        onOpenChange={next => !next && setOpen(undefined)}
      >
        <DialogContent className="max-h-[85dvh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {chosen ? `Edit ${chosen.name}` : 'New technology'}
            </DialogTitle>
          </DialogHeader>
          {chosen ? (
            <ExistingTechnology
              key={chosen.id}
              technology={chosen}
              onSaved={finish}
              onDelete={() => {
                setOpen(undefined);
                remove.mutate(chosen.id);
              }}
            />
          ) : (
            <NewTechnology onSaved={finish} />
          )}
        </DialogContent>
      </Dialog>
    </section>
  );
}

function IconPreview({ icon }: { icon: Icon }) {
  if ('url' in icon) {
    return (
      // * Not next/image, which would have to be told about the files host.
      // oxlint-disable-next-line next/no-img-element
      <img
        src={icon.url}
        alt=""
        width={20}
        height={20}
        className="size-5 object-contain brightness-0 dark:invert"
      />
    );
  }
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="size-5 fill-current">
      <path d={icon.path} />
    </svg>
  );
}

function ExistingTechnology({
  technology,
  onSaved,
  onDelete,
}: {
  technology: OwnerTechnology;
  onSaved: (saved: Saved) => void;
  onDelete: () => void;
}) {
  const save = useTechnologyChange(
    (value: TechnologyInput) => saveTechnology(technology.id, value),
    onSaved
  );
  const used = technology.usedIn.length > 0;
  return (
    <TechnologyForm
      id={`technology-${technology.id}`}
      name={technology.name}
      save={save}
      submitLabel="Save"
    >
      <ConfirmDelete
        name={technology.name}
        title={`Delete ${technology.name}?`}
        onDelete={onDelete}
        disabled={used}
      />
      {used && (
        <p className="w-full text-sm text-muted-foreground">
          In {technology.usedIn.join(', ')}. Remove it there to delete it.
        </p>
      )}
    </TechnologyForm>
  );
}

function NewTechnology({ onSaved }: { onSaved: (saved: Saved) => void }) {
  const add = useTechnologyChange(addTechnology, onSaved);
  return (
    <TechnologyForm
      id="new-technology"
      name=""
      save={add}
      submitLabel="Add"
      // * A new technology named like an icon takes that icon without being asked.
      suggest
    />
  );
}

function TechnologyForm({
  id,
  name,
  save,
  submitLabel,
  suggest = false,
  children,
}: {
  id: string;
  name: string;
  save: ReturnType<typeof useTechnologyChange<TechnologyInput>>;
  submitLabel: string;
  suggest?: boolean;
  children?: React.ReactNode;
}) {
  const [tooLarge, setTooLarge] = useState(false);
  // * Until the Owner types a search of their own, the icons shown are those matching the name.
  const [query, setQuery] = useState<string>();
  const form = useForm({
    defaultValues: { name, simpleIcon: '', file: null as File | null },
    onSubmit: ({ value }) =>
      save.mutate({ ...value, simpleIcon: iconFor(value) }),
    listeners: { onChange: () => save.reset() },
  });
  const typedName = useStore(form.store, state => state.values.name);
  const search = (query ?? typedName).trim();
  const found = useQuery({
    queryKey: ['simple-icons', search],
    queryFn: () => searchSimpleIcons(search),
    enabled: search !== '',
    staleTime: Infinity,
    placeholderData: keepPreviousData,
  });

  // * The picked icon, or the one that carries exactly this name.
  function iconFor(value: {
    name: string;
    simpleIcon: string;
    file: File | null;
  }) {
    if (value.simpleIcon || value.file || !suggest) return value.simpleIcon;
    const wanted = value.name.trim().toLowerCase();
    return (
      found.data?.find(icon => icon.title.toLowerCase() === wanted)?.slug ?? ''
    );
  }

  const errors = fieldErrorsOf(save.error);
  // * A file over the size limit is reported as `file`, the field it is sent in.
  const iconError = tooLarge
    ? `The file is over ${maxUploadMegabytes} MB`
    : (errors.icon ?? errors.file);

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
        <form.Field name="name">
          {field => (
            <div className="flex flex-col gap-2">
              <Label htmlFor={`${id}-name`}>Name</Label>
              <Input
                id={`${id}-name`}
                value={field.state.value}
                onBlur={field.handleBlur}
                onChange={event => field.handleChange(event.target.value)}
                className={touch}
                aria-invalid={Boolean(errors.name)}
                aria-describedby={errors.name ? `${id}-name-error` : undefined}
              />
              {errors.name && (
                <p id={`${id}-name-error`} className="text-sm text-destructive">
                  {errors.name}
                </p>
              )}
            </div>
          )}
        </form.Field>
        <div className="flex flex-col gap-2">
          <Label htmlFor={`${id}-search`}>Icon</Label>
          <Input
            id={`${id}-search`}
            type="search"
            placeholder="Search Simple Icons"
            value={query ?? typedName}
            onChange={event => setQuery(event.target.value)}
            /* * Enter would otherwise save the technology while the search is being typed. */
            onKeyDown={event => event.key === 'Enter' && event.preventDefault()}
            className={touch}
          />
          <form.Subscribe selector={state => state.values}>
            {values => (
              <div className="grid grid-cols-2 gap-2">
                {search !== '' &&
                  found.data?.map(icon => (
                    <Button
                      key={icon.slug}
                      type="button"
                      variant={
                        iconFor(values) === icon.slug ? 'default' : 'outline'
                      }
                      size="lg"
                      className={cn('justify-start', touch)}
                      aria-pressed={iconFor(values) === icon.slug}
                      onClick={() => {
                        form.setFieldValue('simpleIcon', icon.slug);
                        form.setFieldValue('file', null);
                        // * Completes a half-typed name, and leaves a different one alone.
                        const typed = values.name.trim().toLowerCase();
                        if (
                          suggest &&
                          icon.title.toLowerCase().includes(typed)
                        ) {
                          form.setFieldValue('name', icon.title);
                        }
                      }}
                    >
                      <IconPreview icon={{ path: icon.path }} />
                      <span className="truncate">{icon.title}</span>
                    </Button>
                  ))}
              </div>
            )}
          </form.Subscribe>
          {search !== '' && found.data?.length === 0 && (
            <p className="text-sm text-muted-foreground">
              No icon found. Upload one below.
            </p>
          )}
          {found.isError && (
            <p role="alert" className="text-sm">
              The icons could not be searched.
            </p>
          )}
        </div>
        <form.Field name="file">
          {field => (
            <div className="flex flex-col gap-2">
              <Label htmlFor={`${id}-file`}>
                Or upload an icon (PNG or WebP with a transparent background)
              </Label>
              <form.Subscribe selector={state => state.values.simpleIcon}>
                {picked => (
                  <Input
                    /* * Emptied when a Simple Icons icon takes the file's place. */
                    key={picked ? 'picked' : 'empty'}
                    id={`${id}-file`}
                    type="file"
                    accept="image/png,image/webp"
                    className={touch}
                    onChange={event => {
                      const file = event.target.files?.[0] ?? null;
                      /* ! The host refuses a larger request before the API can explain why. */
                      const over =
                        !!file && file.size > maxUploadMegabytes * 1024 * 1024;
                      setTooLarge(over);
                      if (over) {
                        event.target.value = '';
                        field.handleChange(null);
                        return;
                      }
                      field.handleChange(file);
                      if (file) form.setFieldValue('simpleIcon', '');
                    }}
                  />
                )}
              </form.Subscribe>
            </div>
          )}
        </form.Field>
      </fieldset>
      {iconError && (
        <p role="alert" className="text-sm text-destructive">
          {iconError}
        </p>
      )}
      <SaveResult
        save={save}
        wrongLabels={[
          ...(errors.name ? ['Name'] : []),
          ...(errors.icon || errors.file ? ['Icon'] : []),
        ]}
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
