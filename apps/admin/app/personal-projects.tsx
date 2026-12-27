'use client';

import {
  personalProjectEditSchema,
  type OwnerPersonalProject,
  type PersonalProjectEdit,
} from '@portfolio/contracts';
import { useForm, useStore } from '@tanstack/react-form';
import { useQuery } from '@tanstack/react-query';
import { Button, buttonVariants } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  addPersonalProject,
  deletePersonalProject,
  getPersonalProjects,
  orderPersonalProjects,
  savePersonalProject,
} from '@/lib/api';
import { cn, touch } from '@/lib/utils';
import { newestId, useAdded, useOpenAdded, type Added } from './added';
import { EntryPending } from './entry-page';
import { EntryTable } from './entry-table';
import { FormRows } from './form-rows';
import { PortalPage } from './portal-page';
import { fieldErrorsOf, inOrder, SaveResult, useListChange } from './save';
import { PortalLink, useUnsavedWarning } from './unsaved';

type Saved = Awaited<ReturnType<typeof addPersonalProject>>;
type Link = PersonalProjectEdit['links'][number];

const blank: PersonalProjectEdit = {
  name: '',
  summary: '',
  hidden: false,
  links: [],
};

const linkFields = [
  { name: 'label', label: 'Label', type: 'text' },
  { name: 'url', label: 'Address', type: 'url' },
] as const;

function useProjectChange<Value>(
  change: (value: Value) => Promise<Saved>,
  after?: (saved: Saved) => void
) {
  return useListChange(
    'personal-projects',
    saved => saved.projects,
    change,
    after
  );
}

const useProjects = () =>
  useQuery({
    queryKey: ['personal-projects'],
    queryFn: getPersonalProjects,
    staleTime: Infinity,
  });

export function PersonalProjectsEditor() {
  const projects = useProjects();
  const reorder = useProjectChange(orderPersonalProjects);
  const remove = useProjectChange(deletePersonalProject);

  return (
    <PortalPage
      title="Personal projects"
      action={
        <PortalLink
          href="/personal-projects/new"
          className={cn(buttonVariants({ size: 'lg' }), touch)}
        >
          Add project
        </PortalLink>
      }
    >
      {projects.isPending && <p className="text-muted-foreground">Loading…</p>}
      {projects.isError && (
        <p role="alert">
          The personal projects could not be loaded. Reload to try again.
        </p>
      )}
      {projects.data && (
        <EntryTable
          entries={inOrder(projects.data, ({ id }) => id, reorder)}
          nameOf={project => project.name}
          columns={[{ label: 'Summary', cell: project => project.summary }]}
          edit={project => `/personal-projects/${project.id}`}
          order={{ onOrder: reorder.mutate, pending: reorder.isPending }}
          remove={{
            title: project => `Delete the ${project.name} project?`,
            onDelete: remove.mutate,
            pending: remove.isPending,
          }}
        />
      )}
      <SaveResult save={reorder} />
      <SaveResult save={remove} />
    </PortalPage>
  );
}

const back = { href: '/personal-projects', label: 'Personal projects' };

export function NewProjectPage() {
  const { openAdded, leaving } = useOpenAdded();
  const add = useProjectChange(addPersonalProject, saved =>
    openAdded(`/personal-projects/${newestId(saved.projects)}`, saved)
  );

  return (
    <PortalPage title="New personal project" back={back}>
      <ProjectForm
        id="new-project"
        initial={blank}
        save={add}
        leaving={leaving}
        submitLabel="Add project"
      />
    </PortalPage>
  );
}

export function ProjectPage({ id }: { id: number }) {
  const projects = useProjects();
  const project = projects.data?.find(project => project.id === id);

  if (!project) {
    return (
      <EntryPending noun="personal project" back={back} queries={[projects]} />
    );
  }

  return (
    <PortalPage title={project.name} back={back}>
      <ExistingProject project={project} />
    </PortalPage>
  );
}

function ExistingProject({ project }: { project: OwnerPersonalProject }) {
  const save = useProjectChange((value: PersonalProjectEdit) =>
    savePersonalProject(project.id, value)
  );
  const { added, clear } = useAdded(`/personal-projects/${project.id}`);
  return (
    <ProjectForm
      id={`project-${project.id}`}
      initial={{
        name: project.name,
        summary: project.summary,
        hidden: project.hidden,
        links: project.links,
      }}
      save={save}
      submitLabel="Save"
      added={added}
      onEdit={clear}
    />
  );
}

function ProjectForm({
  id,
  initial,
  save,
  submitLabel,
  added,
  onEdit,
  leaving = false,
}: {
  id: string;
  initial: PersonalProjectEdit;
  save: ReturnType<typeof useProjectChange<PersonalProjectEdit>>;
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
        onSuccess: () => form.reset(personalProjectEditSchema.parse(value)),
      }),
    listeners: {
      onChange: () => {
        save.reset();
        onEdit?.();
      },
    },
  });
  useUnsavedWarning(useStore(form.store, state => !state.isDefaultValue));
  const errors = fieldErrorsOf(save.error);
  const wrongLabels = Object.keys(errors).map(key => {
    const [field, index, name] = key.split('.');
    if (field === 'name') return 'Name';
    if (field === 'summary') return 'Summary';
    const label = linkFields.find(linkField => linkField.name === name)?.label;
    return label ? `Link ${Number(index) + 1} ${label}` : 'Links';
  });

  const textInput = (
    inputId: string,
    error: string | undefined,
    value: string,
    onChange: (value: string) => void
  ) => ({
    id: inputId,
    value,
    onChange: (event: { target: { value: string } }) =>
      onChange(event.target.value),
    'aria-invalid': Boolean(error),
    'aria-describedby': error ? `${inputId}-error` : undefined,
  });
  const fieldError = (inputId: string, error: string | undefined) =>
    error && (
      <p id={`${inputId}-error`} className="text-sm text-destructive">
        {error}
      </p>
    );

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
                {...textInput(
                  `${id}-name`,
                  errors.name,
                  field.state.value,
                  field.handleChange
                )}
                className={touch}
              />
              {fieldError(`${id}-name`, errors.name)}
            </div>
          )}
        </form.Field>
        <form.Field name="summary">
          {field => (
            <div className="flex flex-col gap-2">
              <Label htmlFor={`${id}-summary`}>Summary</Label>
              <Textarea
                {...textInput(
                  `${id}-summary`,
                  errors.summary,
                  field.state.value,
                  field.handleChange
                )}
              />
              {fieldError(`${id}-summary`, errors.summary)}
            </div>
          )}
        </form.Field>
        <form.Field name="links">
          {field => {
            const links = field.state.value;
            const change = (index: number, edit: Partial<Link>) =>
              field.handleChange(
                links.map((link, other) =>
                  other === index ? { ...link, ...edit } : link
                )
              );
            return (
              <div className="flex flex-col items-start gap-3">
                <FormRows
                  noun="link"
                  rows={links}
                  onChange={field.handleChange}
                >
                  {(link, index) => (
                    <>
                      {linkFields.map(({ name, label, type }) => {
                        const inputId = `${id}-link-${index}-${name}`;
                        const error = errors[`links.${index}.${name}`];
                        return (
                          <div key={name} className="flex flex-col gap-2">
                            <Label htmlFor={inputId}>{label}</Label>
                            <Input
                              {...textInput(inputId, error, link[name], value =>
                                change(index, { [name]: value })
                              )}
                              type={type}
                              className={touch}
                            />
                            {fieldError(inputId, error)}
                          </div>
                        );
                      })}
                      <Label className="pointer-coarse:h-11">
                        <Checkbox
                          checked={link.hidden}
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
                      ...links,
                      { label: '', url: '', hidden: false },
                    ])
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
      <SaveResult
        save={{ error: save.error, data: save.data ?? added }}
        wrongLabels={wrongLabels}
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
