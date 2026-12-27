'use client';

import {
  companyWorkEditSchema,
  type CompanyWorkEdit,
  type OwnerCompanyWork,
  type OwnerRole,
  type OwnerTechnology,
} from '@portfolio/contracts';
import { useForm, useStore } from '@tanstack/react-form';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Button, buttonVariants } from '@/components/ui/button';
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
  orderCompanyWork,
  saveCompanyWork,
} from '@/lib/api';
import { cn, touch } from '@/lib/utils';
import { newestId, useAdded, useOpenAdded, type Added } from './added';
import { EntryPending } from './entry-page';
import { EntryTable } from './entry-table';
import { FormRows } from './form-rows';
import { PortalPage } from './portal-page';
import { fieldErrorsOf, inOrder, SaveResult, useListChange } from './save';
import { useTechnologies } from './technologies';
import { PortalLink, useUnsavedWarning } from './unsaved';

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

const useCompanyWork = () =>
  useQuery({
    queryKey: ['company-work'],
    queryFn: getCompanyWork,
    staleTime: Infinity,
  });

export function CompanyWorkList({ role }: { role: OwnerRole }) {
  const list = useCompanyWork();
  const reorder = useCompanyWorkChange(orderCompanyWork);
  const remove = useCompanyWorkChange(deleteCompanyWork);
  const all = inOrder(list.data ?? [], ({ id }) => id, reorder);

  // * One order covers every Role, so this Role's work is rearranged within its own places.
  function order(ids: number[]) {
    const next = [...ids];
    reorder.mutate(
      all.map(work => (work.roleId === role.id ? next.shift()! : work.id))
    );
  }

  return (
    <section
      aria-labelledby="company-work-title"
      className="flex w-full flex-col gap-4 border-t pt-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="company-work-title" className="font-medium">
          Company work
        </h2>
        <PortalLink
          href={`/roles/${role.id}/company-work/new`}
          className={cn(buttonVariants({ size: 'lg' }), touch)}
        >
          Add Company work
        </PortalLink>
      </div>
      <p className="text-sm text-muted-foreground">
        A Role with visible Company work is shown in full.
      </p>
      {list.isPending && <p className="text-muted-foreground">Loading…</p>}
      {list.isError && (
        <p role="alert">
          The Company work could not be loaded. Reload to try again.
        </p>
      )}
      {list.data && (
        <EntryTable
          entries={all.filter(work => work.roleId === role.id)}
          nameOf={work => work.name}
          columns={[{ label: 'Summary', cell: work => work.summary }]}
          edit={work => `/roles/${role.id}/company-work/${work.id}`}
          order={{ onOrder: order, pending: reorder.isPending }}
          remove={{
            title: work => `Delete ${work.name}?`,
            onDelete: remove.mutate,
            pending: remove.isPending,
          }}
        />
      )}
      <SaveResult save={reorder} />
      <SaveResult save={remove} />
    </section>
  );
}

const backTo = (role: number) => ({ href: `/roles/${role}`, label: 'Role' });

export function NewCompanyWorkPage({ roleId }: { roleId: number }) {
  const technologies = useTechnologies();
  const { openAdded, leaving } = useOpenAdded();
  const add = useCompanyWorkChange(addCompanyWork, saved =>
    openAdded(
      `/roles/${roleId}/company-work/${newestId(saved.companyWork)}`,
      saved
    )
  );
  const back = backTo(roleId);

  if (!technologies.data) {
    return (
      <EntryPending noun="Company work" back={back} queries={[technologies]} />
    );
  }

  return (
    <PortalPage title="New Company work" back={back}>
      <WorkForm
        id="new-work"
        initial={{
          roleId,
          name: '',
          summary: '',
          points: [],
          technologyIds: [],
          links: [],
          hidden: false,
        }}
        technologies={technologies.data}
        save={add}
        leaving={leaving}
        submitLabel="Add Company work"
      />
    </PortalPage>
  );
}

export function CompanyWorkPage({
  roleId,
  workId,
}: {
  roleId: number;
  workId: number;
}) {
  const list = useCompanyWork();
  const technologies = useTechnologies();
  const work = list.data?.find(
    work => work.id === workId && work.roleId === roleId
  );
  const back = backTo(roleId);

  if (!work || !technologies.data) {
    return (
      <EntryPending
        noun="Company work"
        back={back}
        queries={[list, technologies]}
      />
    );
  }

  return (
    <PortalPage title={work.name} back={back}>
      <ExistingWork work={work} technologies={technologies.data} />
    </PortalPage>
  );
}

function ExistingWork({
  work,
  technologies,
}: {
  work: OwnerCompanyWork;
  technologies: OwnerTechnology[];
}) {
  const save = useCompanyWorkChange((value: CompanyWorkEdit) =>
    saveCompanyWork(work.id, value)
  );
  const { added, clear } = useAdded(
    `/roles/${work.roleId}/company-work/${work.id}`
  );
  return (
    <WorkForm
      id={`work-${work.id}`}
      // * Without the id, which is not a field.
      initial={companyWorkEditSchema.parse(work)}
      technologies={technologies}
      save={save}
      submitLabel="Save"
      added={added}
      onEdit={clear}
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
  added,
  onEdit,
  leaving = false,
}: {
  id: string;
  initial: CompanyWorkEdit;
  technologies: OwnerTechnology[];
  save: ReturnType<typeof useCompanyWorkChange<CompanyWorkEdit>>;
  submitLabel: string;
  added?: Added;
  onEdit?: () => void;
  leaving?: boolean;
}) {
  const form = useForm({
    defaultValues: initial,
    onSubmit: ({ value }) =>
      save.mutate(value, {
        // * Shows the values as stored, which the API has trimmed.
        onSuccess: () => form.reset(companyWorkEditSchema.parse(value)),
      }),
    listeners: {
      onChange: () => {
        save.reset();
        onEdit?.();
      },
    },
  });
  useUnsavedWarning(useStore(form.store, state => !state.isDefaultValue));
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
                <FormRows
                  noun="point"
                  rows={points}
                  onChange={field.handleChange}
                >
                  {(point, index) => (
                    <>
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
                      <Label className="pointer-coarse:h-11">
                        <Checkbox
                          checked={point.hidden}
                          onCheckedChange={hidden => change(index, { hidden })}
                        />
                        Hidden
                      </Label>
                    </>
                  )}
                </FormRows>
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
            const listed = field.state.value;
            const free = technologies.filter(({ id }) => !listed.includes(id));
            return (
              <div className="flex flex-col gap-2">
                <ul aria-label="Technologies" className="flex flex-wrap gap-2">
                  {listed.map(technologyId => (
                    <li key={technologyId}>
                      <Button
                        type="button"
                        variant="secondary"
                        size="lg"
                        className={touch}
                        aria-label={`Remove ${names.get(technologyId)}`}
                        onClick={() =>
                          field.handleChange(
                            listed.filter(other => other !== technologyId)
                          )
                        }
                      >
                        {names.get(technologyId)} ×
                      </Button>
                    </li>
                  ))}
                </ul>
                {/* * Always empty: choosing adds to the technologies above. */}
                <Select<number>
                  value={null}
                  onValueChange={chosen => {
                    if (chosen !== null) {
                      field.handleChange([...listed, chosen]);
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
                <FormRows
                  noun="link"
                  rows={links}
                  onChange={field.handleChange}
                >
                  {(link, index) => (
                    <>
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
                    </>
                  )}
                </FormRows>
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
        save={{ error: save.error, data: save.data ?? added }}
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
      <Button
        type="submit"
        size="lg"
        className={`self-start ${touch}`}
        disabled={save.isPending || leaving}
      >
        {save.isPending ? 'Saving…' : submitLabel}
      </Button>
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
