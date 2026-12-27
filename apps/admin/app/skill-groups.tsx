'use client';

import {
  type OwnerSkillGroup,
  type OwnerTechnology,
  type SkillGroupEdit,
} from '@portfolio/contracts';
import { useForm } from '@tanstack/react-form';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { arrayMove } from '@dnd-kit/sortable';
import { X } from 'lucide-react';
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
import { EditorDialog, useEditorDialog } from './editor-dialog';
import { EntryTable } from './entry-table';
import { fieldErrorsOf, inOrder, SaveResult, useListChange } from './save';
import { SortableList, SortableRow } from './sortable';
import { useTechnologies } from './technologies';
import { PortalPage } from './portal-page';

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

  const dialog = useEditorDialog<Saved>(reorder, remove);
  const chosen = groups.data?.find(group => group.id === dialog.open);
  const names = new Map(
    technologies.data?.map(({ id, name }) => [id, name]) ?? []
  );
  const ready = groups.data && technologies.data;

  return (
    <PortalPage
      title="Skill groups"
      description="The Skills Section and the scrolling strip show these."
      action={
        <Button
          type="button"
          size="lg"
          className={touch}
          disabled={!ready}
          onClick={() => dialog.show('new')}
        >
          Add skill group
        </Button>
      }
    >
      {groups.isPending && <p className="text-muted-foreground">Loading…</p>}
      {(groups.isError || technologies.isError) && (
        <p role="alert">
          The skill groups could not be loaded. Reload to try again.
        </p>
      )}
      {groups.data && technologies.data && (
        <EntryTable
          entries={inOrder(groups.data, ({ id }) => id, reorder)}
          nameOf={group => group.name}
          columns={[
            {
              label: 'Technologies',
              cell: group =>
                group.technologies.map(({ id }) => names.get(id)).join(', '),
            },
          ]}
          edit={group => () => dialog.show(group.id)}
          order={{
            onOrder: ids => dialog.run(reorder, ids),
            pending: reorder.isPending,
          }}
          remove={{
            title: group => `Delete the ${group.name} group?`,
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
        title={chosen ? `Edit ${chosen.name}` : 'New skill group'}
        onClose={dialog.close}
      >
        {technologies.data &&
          (chosen ? (
            <ExistingGroup
              key={chosen.id}
              group={chosen}
              technologies={technologies.data}
              onSaved={dialog.finish}
            />
          ) : (
            <NewGroup
              technologies={technologies.data}
              onSaved={dialog.finish}
            />
          ))}
      </EditorDialog>
    </PortalPage>
  );
}

function ExistingGroup({
  group,
  technologies,
  onSaved,
}: {
  group: OwnerSkillGroup;
  technologies: OwnerTechnology[];
  onSaved: (saved: Saved) => void;
}) {
  const save = useSkillGroupChange(
    (value: SkillGroupEdit) => saveSkillGroup(group.id, value),
    onSaved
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
    />
  );
}

function NewGroup({
  technologies,
  onSaved,
}: {
  technologies: OwnerTechnology[];
  onSaved: (saved: Saved) => void;
}) {
  const add = useSkillGroupChange(addSkillGroup, onSaved);
  return (
    <GroupForm
      id="new-group"
      initial={blank}
      technologies={technologies}
      save={add}
      submitLabel="Add"
    />
  );
}

function GroupForm({
  id,
  initial,
  technologies,
  save,
  submitLabel,
}: {
  id: string;
  initial: SkillGroupEdit;
  technologies: OwnerTechnology[];
  save: ReturnType<typeof useSkillGroupChange<SkillGroupEdit>>;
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
                <SortableList
                  items={members.map(({ id }) => ({
                    id,
                    name: names.get(id)!,
                  }))}
                  onMove={(from, to) =>
                    field.handleChange(arrayMove(members, from, to))
                  }
                >
                  <ol className="flex flex-col gap-2">
                    {members.map(member => {
                      const name = names.get(member.id)!;
                      return (
                        <SortableRow key={member.id} id={member.id} name={name}>
                          {row => (
                            <li
                              ref={row.ref}
                              style={row.style}
                              aria-label={name}
                              className="flex items-center gap-2 bg-popover"
                            >
                              {row.handle}
                              <span className="min-w-0 flex-1 text-sm break-words">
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
                                variant="ghost"
                                size="icon-lg"
                                className="pointer-coarse:size-11"
                                aria-label={`Remove ${name}`}
                                onClick={() =>
                                  field.handleChange(
                                    members.filter(
                                      other => other.id !== member.id
                                    )
                                  )
                                }
                              >
                                <X />
                              </Button>
                            </li>
                          )}
                        </SortableRow>
                      );
                    })}
                  </ol>
                </SortableList>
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
