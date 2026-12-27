'use client';

import { profileEditSchema, type ProfileEdit } from '@portfolio/contracts';
import { useForm, useStore } from '@tanstack/react-form';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { getProfile, saveProfile } from '@/lib/api';
import { fieldErrorsOf, SaveResult, useSave } from './save';
import { useUnsavedWarning } from './unsaved';
import { ProfileFiles } from './profile-files';
import { PortalPage } from './portal-page';

// * A Record, so that a field added to the schema cannot be left off the form.
const fields: Record<
  keyof ProfileEdit,
  { label: string; type?: 'email'; long?: boolean }
> = {
  name: { label: 'Name' },
  headline: { label: 'Headline' },
  location: { label: 'Location' },
  introduction: { label: 'Introduction', long: true },
  email: { label: 'Email', type: 'email' },
  pageTitle: { label: 'Page title' },
  pageDescription: { label: 'Page description', long: true },
};

const fieldNames = Object.keys(fields) as (keyof ProfileEdit)[];

export function ProfileEditor() {
  // * Refetching while the Owner types would be wasted, and only the Portal changes the Profile.
  const profile = useQuery({
    queryKey: ['profile'],
    queryFn: getProfile,
    staleTime: Infinity,
  });

  return (
    <PortalPage title="Profile">
      {profile.isPending && <p className="text-muted-foreground">Loading…</p>}
      {profile.isError && (
        <p role="alert">
          The Profile could not be loaded. Reload to try again.
        </p>
      )}
      {profile.data && (
        <>
          <ProfileFiles profile={profile.data} />
          <ProfileForm initial={profileEditSchema.parse(profile.data)} />
        </>
      )}
    </PortalPage>
  );
}

function ProfileForm({ initial }: { initial: ProfileEdit }) {
  const queryClient = useQueryClient();
  const save = useSave({
    mutationFn: saveProfile,
    onSuccess: ({ profile }) => {
      queryClient.setQueryData(['profile'], profile);
      // * Shows the values as stored, which the API has trimmed.
      form.reset(profileEditSchema.parse(profile));
    },
  });
  const form = useForm({
    defaultValues: initial,
    onSubmit: ({ value }) => {
      save.mutate(value);
    },
    // * The last save's messages no longer describe what is on screen.
    listeners: { onChange: () => save.reset() },
  });
  useUnsavedWarning(useStore(form.store, state => !state.isDefaultValue));
  const fieldErrors = fieldErrorsOf(save.error);
  const wrongLabels = fieldNames
    .filter(name => fieldErrors[name])
    .map(name => fields[name].label);

  return (
    <form
      noValidate
      className="flex flex-col gap-4"
      onSubmit={event => {
        event.preventDefault();
        void form.handleSubmit();
      }}
    >
      {/* * Locked while saving, because the saved values replace the inputs' values. */}
      <fieldset disabled={save.isPending} className="contents">
        {fieldNames.map(name => {
          const { label, type, long } = fields[name];
          return (
            <form.Field key={name} name={name}>
              {field => {
                const props = {
                  id: name,
                  name,
                  value: field.state.value,
                  onBlur: field.handleBlur,
                  onChange: (
                    event: React.ChangeEvent<
                      HTMLInputElement | HTMLTextAreaElement
                    >
                  ) => field.handleChange(event.target.value),
                  'aria-invalid': Boolean(fieldErrors[name]),
                  'aria-describedby': fieldErrors[name]
                    ? `${name}-error`
                    : undefined,
                };
                return (
                  <div className="flex flex-col gap-2">
                    <Label htmlFor={name}>{label}</Label>
                    {long ? (
                      <Textarea {...props} />
                    ) : (
                      <Input
                        {...props}
                        type={type}
                        className="pointer-coarse:h-11"
                      />
                    )}
                    {fieldErrors[name] && (
                      <p
                        id={`${name}-error`}
                        className="text-sm text-destructive"
                      >
                        {fieldErrors[name]}
                      </p>
                    )}
                  </div>
                );
              }}
            </form.Field>
          );
        })}
      </fieldset>
      <SaveResult save={save} wrongLabels={wrongLabels} />
      <Button
        type="submit"
        size="lg"
        className="self-start pointer-coarse:h-11"
        disabled={save.isPending}
      >
        {save.isPending ? 'Saving…' : 'Save'}
      </Button>
    </form>
  );
}
