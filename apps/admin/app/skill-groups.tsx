'use client';

import {
  skillGroupEditSchema,
  type OwnerSkillGroup,
  type OwnerTechnology,
  type SkillGroupEdit,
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
import {
  addSkillGroup,
  deleteSkillGroup,
  getSkillGroups,
  orderSkillGroups,
  saveSkillGroup,
} from '@/lib/api';
import { touch } from '@/lib/utils';
import { ConfirmDelete } from './confirm-delete';
import { fieldErrorsOf, SaveResult, useListChange } from './save';
import { useTechnologies } from './technologies';

type Saved = Awaited<ReturnType<typeof addSkillGroup>>;

const blank: SkillGroupEdit = { name: '', hidden: false, technologies: [] };

function useSkillGroupChange<Value>(
  change: (value: Value) => Promise<Saved>,
  after?: (saved: Saved) => void
) {
  const queryClient = useQueryClient();
  return useListChange(
    'skill-groups',
    saved => saved.groups,
    change,
    saved => {
      // * Each technology says which groups use it.
      void queryClient.invalidateQueries({ queryKey: ['technologies'] });
      after?.(saved);
    }
  );
}

export function SkillGroupsEditor() {
  const groups = useQuery({
    queryKey: ['skill-groups'],
    queryFn: getSkillGroups,
    staleTime: Infinity,
  });
  const technologies = useTechnologies();
  const reorder = useSkillGroupChange(orderSkillGroups);
  // * Held here, because a deleted group's row is gone before the result can be shown.
  const remove = useSkillGroupChange(deleteSkillGroup);

  function move(from: number, to: number) {
    reorder.mutate(swapped(groups.data!, from, to).map(group => group.id));
  }

  return (
    <section
      aria-labelledby="groups-title"
      className="flex w-full flex-col gap-4 border-t pt-4"
    >
      <h2 id="groups-title" className="font-medium">
        Skill groups
      </h2>
      <p className="text-sm text-muted-foreground">
        The Skills Section and the scrolling strip show these.
      </p>
      {groups.isPending && <p className="text-muted-foreground">Loading…</p>}
      {(groups.isError || technologies.isError) && (
        <p role="alert">
          The skill groups could not be loaded. Reload to try again.
        </p>
      )}
      {groups.data && technologies.data && (
        <>
          <ul className="flex flex-col">
            {groups.data.map((group, index) => (
              <li key={group.id} aria-label={group.name}>
                <details>
                  <summary className="cursor-pointer py-1 pointer-coarse:py-3">
                    {group.name}
                    {group.hidden && ' (hidden)'}
                  </summary>
                  <div className="py-3">
                    <ExistingGroup
                      group={group}
                      technologies={technologies.data}
                      onUp={
                        index > 0 ? () => move(index, index - 1) : undefined
                      }
                      onDown={
                        index < groups.data.length - 1
                          ? () => move(index, index + 1)
                          : undefined
                      }
                      moving={reorder.isPending}
                      onDelete={() => remove.mutate(group.id)}
                      deleting={remove.isPending}
                    />
                  </div>
                </details>
              </li>
            ))}
          </ul>
          <SaveResult save={reorder} />
          <SaveResult save={remove} />
          <h3 className="text-sm font-medium">New skill group</h3>
          <NewGroup technologies={technologies.data} />
        </>
      )}
    </section>
  );
}

function swapped<Item>(items: Item[], from: number, to: number) {
  const next = [...items];
  [next[from], next[to]] = [next[to]!, next[from]!];
  return next;
}

function ExistingGroup({
  group,
  technologies,
  onUp,
  onDown,
  moving,
  onDelete,
  deleting,
}: {
  group: OwnerSkillGroup;
  technologies: OwnerTechnology[];
  onUp?: () => void;
  onDown?: () => void;
  moving: boolean;
  onDelete: () => void;
  deleting: boolean;
}) {
  const save = useSkillGroupChange((value: SkillGroupEdit) =>
    saveSkillGroup(group.id, value)
  );
  return (
    <GroupForm
      id={`group-${group.id}`}
      initial={{
        name: group.name,
        hidden: group.hidden,
        technologies: group.technologies,
      }}
      technologies={technologies}
      save={save}
      submitLabel="Save"
    >
      <Button
        type="button"
        variant="outline"
        size="lg"
        className={touch}
        aria-label={`Move ${group.name} up`}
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
        aria-label={`Move ${group.name} down`}
        disabled={!onDown || moving}
        onClick={onDown}
      >
        Down
      </Button>
      <ConfirmDelete
        name={group.name}
        title={`Delete the ${group.name} group?`}
        onDelete={onDelete}
        disabled={deleting}
      />
    </GroupForm>
  );
}

function NewGroup({ technologies }: { technologies: OwnerTechnology[] }) {
  // * Remounted after each add, which empties the form and keeps the message.
  const [added, setAdded] = useState(0);
  const add = useSkillGroupChange(addSkillGroup, () =>
    setAdded(count => count + 1)
  );
  return (
    <GroupForm
      key={added}
      id="new-group"
      initial={blank}
      technologies={technologies}
      save={add}
      submitLabel="Add group"
    />
  );
}

function GroupForm({
  id,
  initial,
  technologies,
  save,
  submitLabel,
  children,
}: {
  id: string;
  initial: SkillGroupEdit;
  technologies: OwnerTechnology[];
  save: ReturnType<typeof useSkillGroupChange<SkillGroupEdit>>;
  submitLabel: string;
  children?: React.ReactNode;
}) {
  const form = useForm({
    defaultValues: initial,
    onSubmit: ({ value }) =>
      save.mutate(value, {
        // * Shows the values as stored, which the API has trimmed.
        onSuccess: () => form.reset(skillGroupEditSchema.parse(value)),
      }),
    listeners: { onChange: () => save.reset() },
  });
  const errors = fieldErrorsOf(save.error);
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
      <fieldset disabled={save.isPending} className="contents">
        <form.Field name="name">
          {field => (
            <div className="flex flex-col gap-2">
              <Label htmlFor={`${id}-name`}>Group name</Label>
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
        <form.Field name="technologies">
          {field => {
            const members = field.state.value;
            const free = technologies.filter(
              technology => !members.some(({ id }) => id === technology.id)
            );
            return (
              <div className="flex flex-col gap-2">
                <ol className="flex flex-col gap-2">
                  {members.map((member, index) => {
                    const name = names.get(member.id);
                    return (
                      <li
                        key={member.id}
                        aria-label={name}
                        className="flex flex-wrap items-center gap-2"
                      >
                        <span className="basis-full text-sm sm:flex-1 sm:basis-auto">
                          {name}
                        </span>
                        <Label className="pointer-coarse:h-11">
                          <Checkbox
                            checked={member.hidden}
                            onCheckedChange={hidden =>
                              field.handleChange(
                                members.map(other =>
                                  other.id === member.id
                                    ? { ...other, hidden }
                                    : other
                                )
                              )
                            }
                          />
                          Hidden
                        </Label>
                        <Button
                          type="button"
                          variant="outline"
                          size="lg"
                          className={touch}
                          aria-label={`Move ${name} up`}
                          disabled={index === 0}
                          onClick={() =>
                            field.handleChange(
                              swapped(members, index, index - 1)
                            )
                          }
                        >
                          Up
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="lg"
                          className={touch}
                          aria-label={`Move ${name} down`}
                          disabled={index === members.length - 1}
                          onClick={() =>
                            field.handleChange(
                              swapped(members, index, index + 1)
                            )
                          }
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
                            field.handleChange(
                              members.filter(other => other.id !== member.id)
                            )
                          }
                        >
                          Remove
                        </Button>
                      </li>
                    );
                  })}
                </ol>
                <Select<number>
                  /* * Always empty: choosing adds to the list above. */
                  value={null}
                  onValueChange={chosen => {
                    if (chosen === null) return;
                    field.handleChange([
                      ...members,
                      { id: chosen, hidden: false },
                    ]);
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
              </div>
            );
          }}
        </form.Field>
      </fieldset>
      {errors.technologies && (
        <p className="text-sm text-destructive">{errors.technologies}</p>
      )}
      <SaveResult
        save={save}
        wrongLabels={[
          ...(errors.name ? ['Group name'] : []),
          ...(errors.technologies ? ['Technologies'] : []),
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
