'use client';

import {
  maxUploadMegabytes,
  technologyEditSchema,
  type Icon,
  type OwnerTechnology,
} from '@portfolio/contracts';
import { useForm } from '@tanstack/react-form';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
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
import { touch } from '@/lib/utils';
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
  // * Held here, because a deleted technology's row is gone before the result can be shown.
  const remove = useTechnologyChange(deleteTechnology);

  return (
    <section
      aria-labelledby="technologies-title"
      className="flex w-full flex-col gap-4 border-t pt-4"
    >
      <h2 id="technologies-title" className="font-medium">
        Technologies
      </h2>
      {technologies.isPending && (
        <p className="text-muted-foreground">Loading…</p>
      )}
      {technologies.isError && (
        <p role="alert">
          The technologies could not be loaded. Reload to try again.
        </p>
      )}
      {technologies.data && (
        <>
          <ul className="flex flex-col">
            {technologies.data.map(technology => (
              <li key={technology.id} aria-label={technology.name}>
                <details>
                  <summary className="flex cursor-pointer items-center gap-2 py-1 pointer-coarse:py-3">
                    <IconPreview icon={technology.icon} />
                    {technology.name}
                  </summary>
                  <div className="py-3">
                    <ExistingTechnology
                      technology={technology}
                      onDelete={() => remove.mutate(technology.id)}
                      deleting={remove.isPending}
                    />
                  </div>
                </details>
              </li>
            ))}
          </ul>
          <SaveResult save={remove} />
          <h3 className="text-sm font-medium">New technology</h3>
          <NewTechnology />
        </>
      )}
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
  onDelete,
  deleting,
}: {
  technology: OwnerTechnology;
  onDelete: () => void;
  deleting: boolean;
}) {
  const save = useTechnologyChange((value: TechnologyInput) =>
    saveTechnology(technology.id, value)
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
        disabled={used || deleting}
      />
      {used && (
        <p className="w-full text-sm text-muted-foreground">
          In {technology.usedIn.join(', ')}. Remove it there to delete it.
        </p>
      )}
    </TechnologyForm>
  );
}

function NewTechnology() {
  // * Remounted after each add, which empties the form and keeps the message.
  const [added, setAdded] = useState(0);
  const add = useTechnologyChange(addTechnology, () =>
    setAdded(count => count + 1)
  );
  return (
    <TechnologyForm
      key={added}
      id="new-technology"
      name=""
      save={add}
      submitLabel="Add technology"
    />
  );
}

function TechnologyForm({
  id,
  name,
  save,
  submitLabel,
  children,
}: {
  id: string;
  name: string;
  save: ReturnType<typeof useTechnologyChange<TechnologyInput>>;
  submitLabel: string;
  children?: React.ReactNode;
}) {
  // * Remounts the icon fields after a save, which clears the search and the chosen file.
  const [saves, setSaves] = useState(0);
  const [tooLarge, setTooLarge] = useState(false);
  const form = useForm({
    defaultValues: { name, simpleIcon: '', file: null as File | null },
    onSubmit: ({ value }) =>
      save.mutate(value, {
        onSuccess: () => {
          // * Shows the name as stored, which the API has trimmed.
          form.reset({
            name: technologyEditSchema.parse(value).name,
            simpleIcon: '',
            file: null,
          });
          setSaves(count => count + 1);
        },
      }),
    listeners: { onChange: () => save.reset() },
  });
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
        <form.Field name="simpleIcon">
          {field => (
            <IconSearch
              key={saves}
              id={`${id}-search`}
              chosen={field.state.value}
              onChoose={slug => {
                field.handleChange(slug);
                form.setFieldValue('file', null);
              }}
            />
          )}
        </form.Field>
        <form.Field name="file">
          {field => (
            <div className="flex flex-col gap-2">
              <Label htmlFor={`${id}-file`}>
                Or upload an icon (PNG or WebP with a transparent background)
              </Label>
              <Input
                /* * Emptied when a Simple Icons icon takes the file's place. */
                key={`${saves}-${field.state.value ? 'chosen' : 'empty'}`}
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

function IconSearch({
  id,
  chosen,
  onChoose,
}: {
  id: string;
  chosen: string;
  onChoose: (slug: string) => void;
}) {
  const [search, setSearch] = useState('');
  const found = useQuery({
    queryKey: ['simple-icons', search.trim()],
    queryFn: () => searchSimpleIcons(search.trim()),
    enabled: search.trim() !== '',
    staleTime: Infinity,
  });

  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>Find an icon in Simple Icons</Label>
      <Input
        id={id}
        type="search"
        value={search}
        onChange={event => setSearch(event.target.value)}
        /* * Enter would otherwise save the technology while the search is being typed. */
        onKeyDown={event => event.key === 'Enter' && event.preventDefault()}
        className={touch}
      />
      {found.data && (
        <div className="flex flex-wrap gap-2">
          {found.data.map(icon => (
            <Button
              key={icon.slug}
              type="button"
              variant={chosen === icon.slug ? 'default' : 'outline'}
              size="lg"
              className={touch}
              aria-pressed={chosen === icon.slug}
              onClick={() => onChoose(chosen === icon.slug ? '' : icon.slug)}
            >
              <IconPreview icon={{ path: icon.path }} />
              {icon.title}
            </Button>
          ))}
          {found.data.length === 0 && (
            <p className="text-sm text-muted-foreground">No icon found.</p>
          )}
        </div>
      )}
      {found.isError && (
        <p role="alert" className="text-sm">
          The icons could not be searched.
        </p>
      )}
    </div>
  );
}
