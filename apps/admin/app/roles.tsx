'use client';

import {
  maxUploadMegabytes,
  roleEditSchema,
  type OwnerRole,
  type RoleEdit,
} from '@portfolio/contracts';
import { useForm, useStore } from '@tanstack/react-form';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Button, buttonVariants } from '@/components/ui/button';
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
import { cn, touch } from '@/lib/utils';
import { newestId, useAdded, useOpenAdded, type Added } from './added';
import { CompanyWorkList } from './company-work';
import { EntryPending } from './entry-page';
import { EntryTable } from './entry-table';
import { monthLabel, MonthPicker } from './month-picker';
import { fieldErrorsOf, inOrder, SaveResult, useListChange } from './save';
import { PortalPage } from './portal-page';
import { PortalLink, useUnsavedWarning } from './unsaved';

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

const useRoles = () =>
  useQuery({
    queryKey: ['roles'],
    queryFn: getRoles,
    staleTime: Infinity,
  });

export function RolesEditor() {
  const roles = useRoles();
  const reorder = useRoleChange(orderRoles);
  const queryClient = useQueryClient();
  const remove = useRoleChange(deleteRole, () => {
    // * A deleted Role takes its Company work, and that work's list of technologies, along.
    void queryClient.invalidateQueries({ queryKey: ['company-work'] });
    void queryClient.invalidateQueries({ queryKey: ['technologies'] });
  });

  return (
    <PortalPage
      title="Roles"
      description="The first Role without an end month is your current one."
      action={
        <PortalLink
          href="/roles/new"
          className={cn(buttonVariants({ size: 'lg' }), touch)}
        >
          Add Role
        </PortalLink>
      }
    >
      {roles.isPending && <p className="text-muted-foreground">Loading…</p>}
      {roles.isError && (
        <p role="alert">The Roles could not be loaded. Reload to try again.</p>
      )}
      {roles.data && (
        <EntryTable
          entries={inOrder(roles.data, ({ id }) => id, reorder)}
          nameOf={role => role.organisation}
          columns={[
            { label: 'Title', cell: role => role.title },
            {
              label: 'Dates',
              cell: role =>
                `${monthLabel(role.startMonth)} to ${monthLabel(role.endMonth ?? '') || 'present'}`,
            },
          ]}
          edit={role => `/roles/${role.id}`}
          order={{ onOrder: reorder.mutate, pending: reorder.isPending }}
          remove={{
            title: role => `Delete the Role at ${role.organisation}?`,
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

const back = { href: '/roles', label: 'Roles' };

export function NewRolePage() {
  const { openAdded, leaving } = useOpenAdded();
  const add = useRoleChange(addRole, saved =>
    openAdded(`/roles/${newestId(saved.roles)}`, saved)
  );

  return (
    <PortalPage title="New Role" back={back}>
      <RoleForm
        id="new-role"
        initial={blank}
        save={add}
        leaving={leaving}
        submitLabel="Add Role"
      />
    </PortalPage>
  );
}

export function RolePage({ id }: { id: number }) {
  const roles = useRoles();
  const role = roles.data?.find(role => role.id === id);

  if (!role) {
    return <EntryPending noun="Role" back={back} queries={[roles]} />;
  }

  return (
    <PortalPage title={role.organisation} back={back}>
      <Logo role={role} />
      <ExistingRole role={role} />
      <CompanyWorkList role={role} />
    </PortalPage>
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

function ExistingRole({ role }: { role: OwnerRole }) {
  const save = useRoleChange((value: RoleEdit) => saveRole(role.id, value));
  const { added, clear } = useAdded(`/roles/${role.id}`);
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
      added={added}
      onEdit={clear}
    />
  );
}

function RoleForm({
  id,
  initial,
  save,
  submitLabel,
  added,
  onEdit,
  leaving = false,
}: {
  id: string;
  initial: RoleEdit;
  save: ReturnType<typeof useRoleChange<RoleEdit>>;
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
        onSuccess: () => form.reset(roleEditSchema.parse(value)),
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
        save={{ error: save.error, data: save.data ?? added }}
        wrongLabels={fields
          .filter(({ name }) => errors[name])
          .map(({ label }) => label)}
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
