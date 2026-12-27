'use client';

import {
  maxUploadMegabytes,
  roleEditSchema,
  type OwnerRole,
  type RoleEdit,
} from '@portfolio/contracts';
import { useForm } from '@tanstack/react-form';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  addRole,
  deleteRole,
  getRoles,
  orderRoles,
  removeRoleLogo,
  saveRole,
  uploadRoleLogo,
} from '@/lib/api';
import { touch } from '@/lib/utils';
import { ConfirmDelete } from './confirm-delete';
import { MonthPicker } from './month-picker';
import { fieldErrorsOf, SaveResult, useListChange } from './save';

type Saved = Awaited<ReturnType<typeof addRole>>;

const blank: RoleEdit = {
  organisation: '',
  title: '',
  startMonth: '',
  endMonth: '',
  url: '',
  summary: '',
  hidden: false,
};

const fields = [
  { name: 'organisation', label: 'Organisation', type: 'text' },
  { name: 'title', label: 'Title', type: 'text' },
  { name: 'startMonth', label: 'Start month', type: 'month' },
  { name: 'endMonth', label: 'End month', type: 'month' },
  { name: 'url', label: 'Link', type: 'url' },
  { name: 'summary', label: 'Summary', type: 'textarea' },
] as const;

function useRoleChange<Value>(
  change: (value: Value) => Promise<Saved>,
  after?: (saved: Saved) => void
) {
  return useListChange('roles', saved => saved.roles, change, after);
}

export function RolesEditor() {
  const roles = useQuery({
    queryKey: ['roles'],
    queryFn: getRoles,
    staleTime: Infinity,
  });
  const reorder = useRoleChange(orderRoles);
  // * Held here, because a deleted Role's row is gone before the result can be shown.
  const queryClient = useQueryClient();
  const remove = useRoleChange(deleteRole, () => {
    // * A deleted Role takes its Company work, and that work's technology tags, along.
    void queryClient.invalidateQueries({ queryKey: ['company-work'] });
    void queryClient.invalidateQueries({ queryKey: ['technologies'] });
  });

  function move(from: number, to: number) {
    const ids = roles.data!.map(role => role.id);
    [ids[from], ids[to]] = [ids[to]!, ids[from]!];
    reorder.mutate(ids);
  }

  return (
    <section
      aria-labelledby="roles-title"
      className="flex w-full flex-col gap-4 border-t pt-4"
    >
      <h2 id="roles-title" className="font-medium">
        Roles
      </h2>
      <p className="text-sm text-muted-foreground">
        The first Role without an end month is your current one.
      </p>
      {roles.isPending && <p className="text-muted-foreground">Loading…</p>}
      {roles.isError && (
        <p role="alert">The Roles could not be loaded. Reload to try again.</p>
      )}
      {roles.data && (
        <>
          <ul className="flex flex-col">
            {roles.data.map((role, index) => (
              <li key={role.id} aria-label={role.organisation}>
                <details>
                  <summary className="cursor-pointer py-1 pointer-coarse:py-3">
                    {role.organisation}
                    {role.hidden && ' (hidden)'}
                  </summary>
                  <div className="flex flex-col gap-4 py-3">
                    <Logo role={role} />
                    <ExistingRole
                      role={role}
                      onUp={
                        index > 0 ? () => move(index, index - 1) : undefined
                      }
                      onDown={
                        index < roles.data.length - 1
                          ? () => move(index, index + 1)
                          : undefined
                      }
                      moving={reorder.isPending}
                      onDelete={() => remove.mutate(role.id)}
                      deleting={remove.isPending}
                    />
                  </div>
                </details>
              </li>
            ))}
          </ul>
          <SaveResult save={reorder} />
          <SaveResult save={remove} />
          <h3 className="text-sm font-medium">New Role</h3>
          <NewRole />
        </>
      )}
    </section>
  );
}

function Logo({ role }: { role: OwnerRole }) {
  const id = `role-${role.id}-logo`;
  const [tooLarge, setTooLarge] = useState(false);
  const upload = useRoleChange((file: File) => uploadRoleLogo(role.id, file));
  const removal = useRoleChange(removeRoleLogo);
  // ! Checked here too: the host refuses a larger request before the API can explain why.
  const problem = tooLarge
    ? `The file is over ${maxUploadMegabytes} MB`
    : fieldErrorsOf(upload.error).file;

  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>Logo</Label>
      {role.logo && (
        <div className="flex items-center gap-3">
          {/* * Not next/image, which would have to be told about the files host. */}
          {/* oxlint-disable-next-line next/no-img-element */}
          <img
            src={role.logo}
            alt="Current logo"
            width={40}
            height={40}
            className="size-10 rounded-sm bg-white object-contain"
          />
          <Button
            type="button"
            variant="outline"
            size="lg"
            className={touch}
            disabled={removal.isPending}
            onClick={() => {
              upload.reset();
              removal.mutate(role.id);
            }}
          >
            Remove logo
          </Button>
        </div>
      )}
      <Input
        id={id}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        disabled={upload.isPending}
        className="pointer-coarse:h-11"
        aria-invalid={Boolean(problem)}
        aria-describedby={problem ? `${id}-error` : undefined}
        onChange={event => {
          const input = event.target;
          const file = input.files?.[0];
          if (!file) return;
          // * Cleared so that choosing the same file again uploads it again.
          input.value = '';
          upload.reset();
          removal.reset();
          const over = file.size > maxUploadMegabytes * 1024 * 1024;
          setTooLarge(over);
          if (!over) upload.mutate(file);
        }}
      />
      {upload.isPending && <p className="text-muted-foreground">Uploading…</p>}
      {problem && (
        <p id={`${id}-error`} role="alert" className="text-destructive">
          {problem}
        </p>
      )}
      {!fieldErrorsOf(upload.error).file && <SaveResult save={upload} />}
      <SaveResult save={removal} />
    </div>
  );
}

function ExistingRole({
  role,
  onUp,
  onDown,
  moving,
  onDelete,
  deleting,
}: {
  role: OwnerRole;
  onUp?: () => void;
  onDown?: () => void;
  moving: boolean;
  onDelete: () => void;
  deleting: boolean;
}) {
  const save = useRoleChange((value: RoleEdit) => saveRole(role.id, value));
  return (
    <RoleForm
      id={`role-${role.id}`}
      initial={{
        organisation: role.organisation,
        title: role.title,
        startMonth: role.startMonth,
        endMonth: role.endMonth ?? '',
        url: role.url ?? '',
        summary: role.summary,
        hidden: role.hidden,
      }}
      save={save}
      submitLabel="Save"
    >
      <Button
        type="button"
        variant="outline"
        size="lg"
        className={touch}
        aria-label={`Move ${role.organisation} up`}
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
        aria-label={`Move ${role.organisation} down`}
        disabled={!onDown || moving}
        onClick={onDown}
      >
        Down
      </Button>
      <ConfirmDelete
        name={role.organisation}
        title={`Delete the Role at ${role.organisation}?`}
        onDelete={onDelete}
        disabled={deleting}
      />
    </RoleForm>
  );
}

function NewRole() {
  // * Remounted after each add, which empties the form and keeps the message.
  const [added, setAdded] = useState(0);
  const add = useRoleChange(addRole, () => setAdded(count => count + 1));
  return (
    <RoleForm
      key={added}
      id="new-role"
      initial={blank}
      save={add}
      submitLabel="Add Role"
    />
  );
}

function RoleForm({
  id,
  initial,
  save,
  submitLabel,
  children,
}: {
  id: string;
  initial: RoleEdit;
  save: ReturnType<typeof useRoleChange<RoleEdit>>;
  submitLabel: string;
  children?: React.ReactNode;
}) {
  const form = useForm({
    defaultValues: initial,
    onSubmit: ({ value }) =>
      save.mutate(value, {
        // * Shows the values as stored, which the API has trimmed.
        onSuccess: () => form.reset(roleEditSchema.parse(value)),
      }),
    listeners: { onChange: () => save.reset() },
  });
  const errors = fieldErrorsOf(save.error);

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
        {fields.map(({ name, label, type }) => (
          <form.Field key={name} name={name}>
            {field => {
              if (type === 'month') {
                return (
                  <MonthPicker
                    id={`${id}-${name}`}
                    label={label}
                    value={field.state.value}
                    onChange={field.handleChange}
                    clearable={name === 'endMonth'}
                    error={errors[name]}
                  />
                );
              }
              const props = {
                id: `${id}-${name}`,
                value: field.state.value,
                onBlur: field.handleBlur,
                onChange: (event: { target: { value: string } }) =>
                  field.handleChange(event.target.value),
                'aria-invalid': Boolean(errors[name]),
                'aria-describedby': errors[name]
                  ? `${id}-${name}-error`
                  : undefined,
              };
              return (
                <div className="flex flex-col gap-2">
                  <Label htmlFor={props.id}>{label}</Label>
                  {type === 'textarea' ? (
                    <Textarea {...props} />
                  ) : (
                    <Input {...props} type={type} className={touch} />
                  )}
                  {errors[name] && (
                    <p
                      id={`${id}-${name}-error`}
                      className="text-sm text-destructive"
                    >
                      {errors[name]}
                    </p>
                  )}
                </div>
              );
            }}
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
        wrongLabels={fields
          .filter(({ name }) => errors[name])
          .map(({ label }) => label)}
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
