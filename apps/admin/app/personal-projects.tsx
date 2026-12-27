'use client';

import {
  personalProjectEditSchema,
  type OwnerPersonalProject,
  type PersonalProjectEdit,
} from '@portfolio/contracts';
import { useForm } from '@tanstack/react-form';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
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
import { touch } from '@/lib/utils';
import { ConfirmDelete } from './confirm-delete';
import { fieldErrorsOf, SaveResult, useListChange } from './save';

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

function swapped<Item>(items: Item[], from: number, to: number) {
  const next = [...items];
  [next[from], next[to]] = [next[to]!, next[from]!];
  return next;
}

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

export function PersonalProjectsEditor() {
  const projects = useQuery({
    queryKey: ['personal-projects'],
    queryFn: getPersonalProjects,
    staleTime: Infinity,
  });
  const reorder = useProjectChange(orderPersonalProjects);
  // * Held here, because a deleted project's row is gone before the result can be shown.
  const remove = useProjectChange(deletePersonalProject);

  function move(from: number, to: number) {
    reorder.mutate(swapped(projects.data!, from, to).map(({ id }) => id));
  }

  return (
    <section
      aria-labelledby="projects-title"
      className="flex w-full flex-col gap-4 border-t pt-4"
    >
      <h2 id="projects-title" className="font-medium">
        Personal projects
      </h2>
      {projects.isPending && <p className="text-muted-foreground">Loading…</p>}
      {projects.isError && (
        <p role="alert">
          The personal projects could not be loaded. Reload to try again.
        </p>
      )}
      {projects.data && (
        <>
          <ul className="flex flex-col">
            {projects.data.map((project, index) => (
              <li key={project.id} aria-label={project.name}>
                <details>
                  <summary className="cursor-pointer py-1 pointer-coarse:py-3">
                    {project.name}
                    {project.hidden && ' (hidden)'}
                  </summary>
                  <div className="py-3">
                    <ExistingProject
                      project={project}
                      onUp={
                        index > 0 ? () => move(index, index - 1) : undefined
                      }
                      onDown={
                        index < projects.data.length - 1
                          ? () => move(index, index + 1)
                          : undefined
                      }
                      moving={reorder.isPending}
                      onDelete={() => remove.mutate(project.id)}
                      deleting={remove.isPending}
                    />
                  </div>
                </details>
              </li>
            ))}
          </ul>
          <SaveResult save={reorder} />
          <SaveResult save={remove} />
          <h3 className="text-sm font-medium">New personal project</h3>
          <NewProject />
        </>
      )}
    </section>
  );
}

function ExistingProject({
  project,
  onUp,
  onDown,
  moving,
  onDelete,
  deleting,
}: {
  project: OwnerPersonalProject;
  onUp?: () => void;
  onDown?: () => void;
  moving: boolean;
  onDelete: () => void;
  deleting: boolean;
}) {
  const save = useProjectChange((value: PersonalProjectEdit) =>
    savePersonalProject(project.id, value)
  );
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
    >
      <Button
        type="button"
        variant="outline"
        size="lg"
        className={touch}
        aria-label={`Move ${project.name} up`}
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
        aria-label={`Move ${project.name} down`}
        disabled={!onDown || moving}
        onClick={onDown}
      >
        Down
      </Button>
      <ConfirmDelete
        name={project.name}
        title={`Delete the ${project.name} project?`}
        onDelete={onDelete}
        disabled={deleting}
      />
    </ProjectForm>
  );
}

function NewProject() {
  // * Remounted after each add, which empties the form and keeps the message.
  const [added, setAdded] = useState(0);
  const add = useProjectChange(addPersonalProject, () =>
    setAdded(count => count + 1)
  );
  return (
    <ProjectForm
      key={added}
      id="new-project"
      initial={blank}
      save={add}
      submitLabel="Add project"
    />
  );
}

function ProjectForm({
  id,
  initial,
  save,
  submitLabel,
  children,
}: {
  id: string;
  initial: PersonalProjectEdit;
  save: ReturnType<typeof useProjectChange<PersonalProjectEdit>>;
  submitLabel: string;
  children?: React.ReactNode;
}) {
  const form = useForm({
    defaultValues: initial,
    onSubmit: ({ value }) =>
      save.mutate(value, {
        // * Shows the values as stored, which the API has trimmed.
        onSuccess: () => form.reset(personalProjectEditSchema.parse(value)),
      }),
    listeners: { onChange: () => save.reset() },
  });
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
                <ol className="flex w-full flex-col gap-3">
                  {links.map((link, index) => (
                    <li
                      // * A link has no id until it is saved, and every input is controlled.
                      key={index}
                      aria-label={`Link ${index + 1}`}
                      className="flex flex-col gap-2 border-l pl-3"
                    >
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
                      <div className="flex flex-wrap items-center gap-2">
                        <Label className="pointer-coarse:h-11">
                          <Checkbox
                            checked={link.hidden}
                            onCheckedChange={hidden =>
                              change(index, { hidden })
                            }
                          />
                          Hidden
                        </Label>
                        <Button
                          type="button"
                          variant="outline"
                          size="lg"
                          className={touch}
                          aria-label={`Move link ${index + 1} up`}
                          disabled={index === 0}
                          onClick={() =>
                            field.handleChange(swapped(links, index, index - 1))
                          }
                        >
                          Up
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="lg"
                          className={touch}
                          aria-label={`Move link ${index + 1} down`}
                          disabled={index === links.length - 1}
                          onClick={() =>
                            field.handleChange(swapped(links, index, index + 1))
                          }
                        >
                          Down
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="lg"
                          className={touch}
                          aria-label={`Remove link ${index + 1}`}
                          onClick={() =>
                            field.handleChange(
                              links.filter((_, other) => other !== index)
                            )
                          }
                        >
                          Remove
                        </Button>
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
      <SaveResult save={save} wrongLabels={wrongLabels} />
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
