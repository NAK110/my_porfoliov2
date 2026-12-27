'use client';

import {
  companyWorkEditSchema,
  type CompanyWorkEdit,
  type OwnerCompanyWork,
  type OwnerRole,
  type OwnerTechnology,
} from '@portfolio/contracts';
import { useForm } from '@tanstack/react-form';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import {
  addCompanyWork,
  deleteCompanyWork,
  getCompanyWork,
  getRoles,
  orderCompanyWork,
  saveCompanyWork,
} from '@/lib/api';
import { touch } from '@/lib/utils';
import { ConfirmDelete } from './confirm-delete';
import { fieldErrorsOf, SaveResult, useListChange } from './save';
import { useTechnologies } from './technologies';

type Saved = Awaited<ReturnType<typeof addCompanyWork>>;

function useCompanyWorkChange<Value>(
  change: (value: Value) => Promise<Saved>,
  after?: (saved: Saved) => void
) {
  const queryClient = useQueryClient();
  return useListChange(
    'company-work',
    saved => saved.companyWork,
    change,
    saved => {
      // * Each technology says what uses it.
      void queryClient.invalidateQueries({ queryKey: ['technologies'] });
      after?.(saved);
    }
  );
}

export function CompanyWorkEditor() {
  const roles = useQuery({
    queryKey: ['roles'],
    queryFn: getRoles,
    staleTime: Infinity,
  });
  const list = useQuery({
    queryKey: ['company-work'],
    queryFn: getCompanyWork,
    staleTime: Infinity,
  });
  const technologies = useTechnologies();
  const reorder = useCompanyWorkChange(orderCompanyWork);
  // * Held here, because deleted work's row is gone before the result can be shown.
  const remove = useCompanyWorkChange(deleteCompanyWork);

  // * One order covers every Role, so two neighbours of one Role swap places within it.
  function swap(first: number, second: number) {
    reorder.mutate(
      list.data!.map(({ id }) =>
        id === first ? second : id === second ? first : id
      )
    );
  }

  return (
    <section
      aria-labelledby="company-work-title"
      className="flex w-full flex-col gap-4 border-t pt-4"
    >
      <h2 id="company-work-title" className="font-medium">
        Company work
      </h2>
      <p className="text-sm text-muted-foreground">
        A Role with visible Company work is shown in full.
      </p>
      {(roles.isPending || list.isPending) && (
        <p className="text-muted-foreground">Loading…</p>
      )}
      {(roles.isError || list.isError || technologies.isError) && (
        <p role="alert">
          The Company work could not be loaded. Reload to try again.
        </p>
      )}
      {roles.data && list.data && technologies.data && (
        <>
          {roles.data.map(role => {
            const own = list.data.filter(work => work.roleId === role.id);
            return (
              <div
                key={role.id}
                role="group"
                aria-label={`${role.organisation} Company work`}
                className="flex flex-col gap-2"
              >
                <h3 className="text-sm font-medium">
                  {role.organisation}, {role.title}
                </h3>
                <ul className="flex flex-col">
                  {own.map((work, index) => (
                    <li key={work.id} aria-label={work.name}>
                      <details>
                        <summary className="cursor-pointer py-1 pointer-coarse:py-3">
                          {work.name}
                          {work.hidden && ' (hidden)'}
                        </summary>
                        <div className="py-3">
                          <ExistingWork
                            work={work}
                            technologies={technologies.data}
                            onUp={
                              index > 0
                                ? () => swap(work.id, own[index - 1]!.id)
                                : undefined
                            }
                            onDown={
                              index < own.length - 1
                                ? () => swap(work.id, own[index + 1]!.id)
                                : undefined
                            }
                            moving={reorder.isPending}
                            onDelete={() => remove.mutate(work.id)}
                            deleting={remove.isPending}
                          />
                        </div>
                      </details>
                    </li>
                  ))}
                </ul>
                <details>
                  <summary className="cursor-pointer py-1 text-sm pointer-coarse:py-3">
                    New Company work
                  </summary>
                  <div className="py-3">
                    <NewWork role={role} technologies={technologies.data} />
                  </div>
                </details>
              </div>
            );
          })}
          <SaveResult save={reorder} />
          <SaveResult save={remove} />
        </>
      )}
    </section>
  );
}

function ExistingWork({
  work,
  technologies,
  onUp,
  onDown,
  moving,
  onDelete,
  deleting,
}: {
  work: OwnerCompanyWork;
  technologies: OwnerTechnology[];
  onUp?: () => void;
  onDown?: () => void;
  moving: boolean;
  onDelete: () => void;
  deleting: boolean;
}) {
  const save = useCompanyWorkChange((value: CompanyWorkEdit) =>
    saveCompanyWork(work.id, value)
  );
  return (
    <WorkForm
      id={`work-${work.id}`}
      // * Without the id, which is not a field.
      initial={companyWorkEditSchema.parse(work)}
      technologies={technologies}
      save={save}
      submitLabel="Save"
    >
      <Button
        type="button"
        variant="outline"
        size="lg"
        className={touch}
        aria-label={`Move ${work.name} up`}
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
        aria-label={`Move ${work.name} down`}
        disabled={!onDown || moving}
        onClick={onDown}
      >
        Down
      </Button>
      <ConfirmDelete
        name={work.name}
        title={`Delete ${work.name}?`}
        onDelete={onDelete}
        disabled={deleting}
      />
    </WorkForm>
  );
}

function NewWork({
  role,
  technologies,
}: {
  role: OwnerRole;
  technologies: OwnerTechnology[];
}) {
  // * Remounted after each add, which empties the form and keeps the message.
  const [added, setAdded] = useState(0);
  const add = useCompanyWorkChange(addCompanyWork, () =>
    setAdded(count => count + 1)
  );
  return (
    <WorkForm
      key={added}
      id={`new-work-${role.id}`}
      initial={{
        roleId: role.id,
        name: '',
        summary: '',
        points: [],
        technologyIds: [],
        links: [],
        hidden: false,
      }}
      technologies={technologies}
      save={add}
      submitLabel="Add Company work"
    />
  );
}

type Errors = Record<string, string>;

function WorkForm({
  id,
  initial,
  technologies,
  save,
  submitLabel,
  children,
}: {
  id: string;
  initial: CompanyWorkEdit;
  technologies: OwnerTechnology[];
  save: ReturnType<typeof useCompanyWorkChange<CompanyWorkEdit>>;
  submitLabel: string;
  children?: React.ReactNode;
}) {
  const form = useForm({
    defaultValues: initial,
    onSubmit: ({ value }) =>
      save.mutate(value, {
        // * Shows the values as stored, which the API has trimmed.
        onSuccess: () => form.reset(companyWorkEditSchema.parse(value)),
      }),
    listeners: { onChange: () => save.reset() },
  });
  const errors: Errors = fieldErrorsOf(save.error);
  const wrong = (prefix: string) =>
    Object.keys(errors).some(key => key.split('.')[0] === prefix);
  const names = new Map(technologies.map(({ id, name }) => [id, name]));

  return (
    <form
      noValidate
      className="flex flex-col gap-3"
      onSubmit={event => {
        event.preventDefault();
        void form.handleSubmit();
      }}
    >
      <p className="text-sm text-muted-foreground">
        Everything here is public. Say what the product does and your part in
        it, and leave out employer internals: business rules, infrastructure and
        anything confidential.
      </p>
      <fieldset disabled={save.isPending} className="contents">
        <form.Field name="name">
          {field => (
            <Text
              id={`${id}-name`}
              label="Name"
              value={field.state.value}
              onChange={field.handleChange}
              error={errors.name}
            />
          )}
        </form.Field>
        <form.Field name="summary">
          {field => (
            <Text
              id={`${id}-summary`}
              label="Summary"
              multiline
              value={field.state.value}
              onChange={field.handleChange}
              error={errors.summary}
            />
          )}
        </form.Field>
        <form.Field name="points">
          {field => {
            const points = field.state.value;
            const change = (index: number, edit: object) =>
              field.handleChange(
                points.map((point, other) =>
                  other === index ? { ...point, ...edit } : point
                )
              );
            return (
              <div className="flex flex-col gap-3">
                <ol className="flex flex-col gap-3">
                  {points.map((point, index) => (
                    <li
                      key={index}
                      aria-label={`Point ${index + 1}`}
                      className="flex flex-col gap-2 border-l pl-3"
                    >
                      <Text
                        id={`${id}-point-${index}-label`}
                        label="Label"
                        value={point.label}
                        onChange={label => change(index, { label })}
                        error={errors[`points.${index}.label`]}
                      />
                      <Text
                        id={`${id}-point-${index}-text`}
                        label="Text"
                        multiline
                        value={point.text}
                        onChange={text => change(index, { text })}
                        error={errors[`points.${index}.text`]}
                      />
                      <div className="flex flex-wrap items-center gap-2">
                        <Label className="pointer-coarse:h-11">
                          <Checkbox
                            checked={point.hidden}
                            onCheckedChange={hidden =>
                              change(index, { hidden })
                            }
                          />
                          Hidden
                        </Label>
                        <RowButtons
                          name={`point ${index + 1}`}
                          items={points}
                          index={index}
                          onChange={field.handleChange}
                        />
                      </div>
                    </li>
                  ))}
                </ol>
                <Button
                  type="button"
                  variant="outline"
                  size="lg"
                  className={touch}
                  onClick={() =>
                    field.handleChange([
                      ...points,
                      { label: '', text: '', hidden: false },
                    ])
                  }
                >
                  Add point
                </Button>
              </div>
            );
          }}
        </form.Field>
        <form.Field name="technologyIds">
          {field => {
            const tagged = field.state.value;
            const free = technologies.filter(({ id }) => !tagged.includes(id));
            return (
              <div className="flex flex-col gap-2">
                <ul aria-label="Technologies" className="flex flex-wrap gap-2">
                  {tagged.map(tag => (
                    <li key={tag}>
                      <Button
                        type="button"
                        variant="secondary"
                        size="lg"
                        className={touch}
                        aria-label={`Remove ${names.get(tag)}`}
                        onClick={() =>
                          field.handleChange(
                            tagged.filter(other => other !== tag)
                          )
                        }
                      >
                        {names.get(tag)} ×
                      </Button>
                    </li>
                  ))}
                </ul>
                <Select<number>
                  /* * Always empty: choosing adds to the tags above. */
                  value={null}
                  onValueChange={chosen => {
                    if (chosen !== null) {
                      field.handleChange([...tagged, chosen]);
                    }
                  }}
                  disabled={free.length === 0 || save.isPending}
                >
                  <SelectTrigger
                    className="w-full pointer-coarse:data-[size=default]:h-11"
                    aria-label="Add a technology"
                  >
                    <SelectValue placeholder="Add a technology" />
                  </SelectTrigger>
                  <SelectContent>
                    {free.map(technology => (
                      <SelectItem
                        key={technology.id}
                        value={technology.id}
                        className="pointer-coarse:py-3"
                      >
                        {technology.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {errors.technologyIds && (
                  <p className="text-sm text-destructive">
                    {errors.technologyIds}
                  </p>
                )}
              </div>
            );
          }}
        </form.Field>
        <form.Field name="links">
          {field => {
            const links = field.state.value;
            const change = (index: number, edit: object) =>
              field.handleChange(
                links.map((link, other) =>
                  other === index ? { ...link, ...edit } : link
                )
              );
            return (
              <div className="flex flex-col gap-3">
                <ol className="flex flex-col gap-3">
                  {links.map((link, index) => (
                    <li
                      key={index}
                      aria-label={`Link ${index + 1}`}
                      className="flex flex-col gap-2 border-l pl-3"
                    >
                      <Text
                        id={`${id}-link-${index}-label`}
                        label="Link label"
                        value={link.label}
                        onChange={label => change(index, { label })}
                        error={errors[`links.${index}.label`]}
                      />
                      <Text
                        id={`${id}-link-${index}-url`}
                        label="Link address"
                        value={link.url}
                        onChange={url => change(index, { url })}
                        error={errors[`links.${index}.url`]}
                      />
                      <div className="flex flex-wrap items-center gap-2">
                        <RowButtons
                          name={`link ${index + 1}`}
                          items={links}
                          index={index}
                          onChange={field.handleChange}
                        />
                      </div>
                    </li>
                  ))}
                </ol>
                <Button
                  type="button"
                  variant="outline"
                  size="lg"
                  className={touch}
                  onClick={() =>
                    field.handleChange([...links, { label: '', url: '' }])
                  }
                >
                  Add link
                </Button>
              </div>
            );
          }}
        </form.Field>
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
      {errors.roleId && (
        <p className="text-sm text-destructive">{errors.roleId}</p>
      )}
      <SaveResult
        save={save}
        wrongLabels={[
          ['name', 'Name'],
          ['summary', 'Summary'],
          ['points', 'Points'],
          ['technologyIds', 'Technologies'],
          ['links', 'Links'],
          ['roleId', 'Role'],
        ]
          .filter(([key]) => wrong(key!))
          .map(([, label]) => label!)}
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

function Text({
  id,
  label,
  value,
  onChange,
  error,
  multiline,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  multiline?: boolean;
}) {
  const props = {
    id,
    value,
    onChange: (event: { target: { value: string } }) =>
      onChange(event.target.value),
    'aria-invalid': Boolean(error),
    'aria-describedby': error ? `${id}-error` : undefined,
  };
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>{label}</Label>
      {multiline ? (
        <Textarea {...props} />
      ) : (
        <Input {...props} className={touch} />
      )}
      {error && (
        <p id={`${id}-error`} className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

// * Moves or removes one row of a list that is saved with the rest of the form.
function RowButtons<Item>({
  name,
  items,
  index,
  onChange,
}: {
  name: string;
  items: Item[];
  index: number;
  onChange: (items: Item[]) => void;
}) {
  const move = (to: number) => {
    const next = [...items];
    [next[index], next[to]] = [next[to]!, next[index]!];
    onChange(next);
  };
  return (
    <>
      <Button
        type="button"
        variant="outline"
        size="lg"
        className={touch}
        aria-label={`Move ${name} up`}
        disabled={index === 0}
        onClick={() => move(index - 1)}
      >
        Up
      </Button>
      <Button
        type="button"
        variant="outline"
        size="lg"
        className={touch}
        aria-label={`Move ${name} down`}
        disabled={index === items.length - 1}
        onClick={() => move(index + 1)}
      >
        Down
      </Button>
      <Button
        type="button"
        variant="outline"
        size="lg"
        className={touch}
        aria-label={`Remove ${name}`}
        onClick={() =>
          onChange(items.filter((_item, other) => other !== index))
        }
      >
        Remove
      </Button>
    </>
  );
}
