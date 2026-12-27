'use client';

import { profileEditSchema, type ProfileEdit } from '@portfolio/contracts';
import { useForm } from '@tanstack/react-form';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { ApiError, getProfile, saveProfile } from '@/lib/api';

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
    <section className="flex w-full flex-col gap-4">
      <h2 className="font-medium">Profile</h2>
      {profile.isPending && <p className="text-muted-foreground">Loading…</p>}
      {profile.isError && (
        <p role="alert">
          The Profile could not be loaded. Reload to try again.
        </p>
      )}
      {profile.data && (
        <ProfileForm initial={profileEditSchema.parse(profile.data)} />
      )}
    </section>
  );
}

function ProfileForm({ initial }: { initial: ProfileEdit }) {
  const queryClient = useQueryClient();
  const save = useMutation({
    mutationFn: saveProfile,
    onSuccess: ({ profile }) => {
      queryClient.setQueryData(['profile'], profile);
      // * Shows the values as stored, which the API has trimmed.
      form.reset(profileEditSchema.parse(profile));
    },
    onError: error => {
      // * An ended session is noticed by the owner query, which leads back to sign-in.
      if (error instanceof ApiError && [401, 403].includes(error.status)) {
        void queryClient.invalidateQueries({ queryKey: ['owner'] });
      }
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
  const fieldErrors = save.error instanceof ApiError ? save.error.fields : {};
  const wrongLabels = fieldNames
    .filter(name => fieldErrors[name])
    .map(name => fields[name].label);
  const failure =
    save.error instanceof ApiError
      ? `The API answered ${save.error.status}.`
      : 'The API could not be reached.';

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
      {save.isError && (
        <p role="alert" className="text-destructive">
          {wrongLabels.length > 0
            ? `Not saved. Check: ${wrongLabels.join(', ')}.`
            : `Not saved. ${failure} Try again.`}
        </p>
      )}
      {save.data?.refreshed === false && (
        <p role="alert">
          Saved, but the public site could not be refreshed. It refreshes itself
          about once an hour.
        </p>
      )}
      <p role="status">
        {save.data?.refreshed && 'Saved. The public site is up to date.'}
      </p>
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
