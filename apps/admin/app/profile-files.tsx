'use client';

import { maxUploadMegabytes, type Profile } from '@portfolio/contracts';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { uploadProfileFile } from '@/lib/api';
import { fieldErrorsOf, SaveResult, useSave } from './save';

const files = {
  portrait: { label: 'Portrait', accept: 'image/jpeg,image/png,image/webp' },
  resume: { label: 'Résumé', accept: 'application/pdf' },
} as const;

export function ProfileFiles({ profile }: { profile: Profile }) {
  const site = process.env.NEXT_PUBLIC_SITE_URL;
  // * A path that was seeded before uploads existed is relative to the public site.
  const address = (value: string) => new URL(value, site).href;

  return (
    <>
      <FileUpload field="portrait">
        {/* * Not next/image, which would have to be told about the files host. */}
        {/* oxlint-disable-next-line next/no-img-element */}
        <img
          src={address(profile.portrait)}
          alt="Current portrait"
          width={72}
          height={72}
          className="size-18 rounded-full object-cover"
        />
      </FileUpload>
      <FileUpload field="resume">
        <a
          href={address(profile.resume)}
          target="_blank"
          className="self-start underline underline-offset-4 pointer-coarse:py-3"
        >
          Current résumé
        </a>
      </FileUpload>
    </>
  );
}

function FileUpload({
  field,
  children,
}: {
  field: keyof typeof files;
  children: React.ReactNode;
}) {
  const { label, accept } = files[field];
  const queryClient = useQueryClient();
  const [tooLarge, setTooLarge] = useState(false);
  const upload = useSave({
    mutationFn: (file: File) => uploadProfileFile(field, file),
    onSuccess: ({ profile }) => queryClient.setQueryData(['profile'], profile),
  });
  // ! Checked here too: the host refuses a larger request before the API can explain why.
  const problem = tooLarge
    ? `The file is over ${maxUploadMegabytes} MB`
    : fieldErrorsOf(upload.error).file;

  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={field}>{label}</Label>
      {children}
      <Input
        id={field}
        type="file"
        accept={accept}
        disabled={upload.isPending}
        className="pointer-coarse:h-11"
        aria-invalid={Boolean(problem)}
        aria-describedby={problem ? `${field}-error` : undefined}
        onChange={event => {
          const input = event.target;
          const file = input.files?.[0];
          if (!file) return;
          // * Cleared so that choosing the same file again uploads it again.
          input.value = '';
          upload.reset();
          const over = file.size > maxUploadMegabytes * 1024 * 1024;
          setTooLarge(over);
          if (!over) upload.mutate(file);
        }}
      />
      {upload.isPending && <p className="text-muted-foreground">Uploading…</p>}
      {problem && (
        <p id={`${field}-error`} role="alert" className="text-destructive">
          {problem}
        </p>
      )}
      {!fieldErrorsOf(upload.error).file && <SaveResult save={upload} />}
    </div>
  );
}
