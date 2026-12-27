import { z } from 'zod';

const requiredText = z.string().trim().min(1, 'Required');

// * The fields the Owner types. The portrait and résumé are files, so they are not among them.
export const profileEditSchema = z.object({
  name: requiredText,
  headline: requiredText,
  location: requiredText,
  introduction: requiredText,
  email: z.string().trim().pipe(z.email('Enter an email address')),
  pageTitle: requiredText,
  pageDescription: requiredText,
});

export type ProfileEdit = z.infer<typeof profileEditSchema>;

export const profileSchema = profileEditSchema.extend({
  portrait: z.string().min(1),
  resume: z.string().min(1),
});

export type Profile = z.infer<typeof profileSchema>;

export const ownerSchema = z.object({
  name: z.string().min(1),
});

export type Owner = z.infer<typeof ownerSchema>;

export const profileSaveSchema = z.object({
  profile: profileSchema,
  // * False when the save succeeded but the public site could not be told about it.
  refreshed: z.boolean(),
});

export const rejectionSchema = z.object({
  error: z.string(),
  // * Keyed by field name, so the Portal can show each message beside its field.
  fields: z.record(z.string(), z.string()).optional(),
});

// ! Vercel refuses request bodies over 4.5 MB, so the limit leaves room for the rest of the form.
export const maxUploadMegabytes = 4;
