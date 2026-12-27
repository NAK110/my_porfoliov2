import { z } from 'zod';

export const profileSchema = z.object({
  name: z.string().min(1),
  headline: z.string().min(1),
  location: z.string().min(1),
  introduction: z.string().min(1),
  email: z.email(),
  portrait: z.string().min(1),
  pageTitle: z.string().min(1),
  pageDescription: z.string().min(1),
  resume: z.string().min(1),
});

export type Profile = z.infer<typeof profileSchema>;

export const ownerSchema = z.object({
  name: z.string().min(1),
});

export type Owner = z.infer<typeof ownerSchema>;
