'use client';

import { profileEditSchema, type ProfileEdit } from '@portfolio/contracts';
import { useForm } from '@tanstack/react-form';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { ApiError, getProfile, saveProfile } from '@/lib/api';

const fields: {
  name: keyof ProfileEdit;
  label: string;
  type?: 'email';
  long?: boolean;
}[] = [
  { name: 'name', label: 'Name' },
  { name: 'headline', label: 'Headline' },
  { name: 'location', label: 'Location' },
  { name: 'introduction', label: 'Introduction', long: true },
  { name: 'email', label: 'Email', type: 'email' },
  { name: 'pageTitle', label: 'Page title' },
  { name: 'pageDescription', label: 'Page description', long: true },
];

export function ProfileSection() {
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
  });
  const wrong = save.error instanceof ApiError ? save.error.fields : {};
  const wrongLabels = fields
    .filter(field => wrong[field.name])
    .map(field => field.label);

  return (
    <form
      noValidate
      className="flex flex-col gap-4"
      onSubmit={event => {
        event.preventDefault();
        void form.handleSubmit();
      }}
    >
      {fields.map(({ name, label, type, long }) => (
        <form.Field key={name} name={name}>
          {field => {
            const props = {
              id: name,
              name,
              value: field.state.value,
              onBlur: field.handleBlur,
              onChange: (
                event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
              ) => field.handleChange(event.target.value),
              'aria-invalid': Boolean(wrong[name]),
              'aria-describedby': wrong[name] ? `${name}-error` : undefined,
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
                {wrong[name] && (
                  <p id={`${name}-error`} className="text-sm text-destructive">
                    {wrong[name]}
                  </p>
                )}
              </div>
            );
          }}
        </form.Field>
      ))}
      {save.isError && (
        <p role="alert" className="text-destructive">
          {wrongLabels.length > 0
            ? `Not saved. Check: ${wrongLabels.join(', ')}.`
            : 'Not saved. The API could not be reached. Try again.'}
        </p>
      )}
      {save.data?.refreshed === false && (
        <p role="alert">
          Saved, but the public site could not be refreshed. It will update
          within an hour.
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
