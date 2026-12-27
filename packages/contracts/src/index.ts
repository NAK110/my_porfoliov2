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

const webAddress = z.url({
  protocol: /^https?$/,
  error: 'Enter a web address',
});

export const contactLinkEditSchema = z.object({
  label: requiredText,
  // ! Limited to web addresses, so that no `javascript:` link can reach the public page.
  url: z.string().trim().pipe(webAddress),
  hidden: z.boolean(),
});

export type ContactLinkEdit = z.infer<typeof contactLinkEditSchema>;

export const contactLinkSchema = contactLinkEditSchema
  .omit({ hidden: true })
  .extend({ id: z.number().int() });

export const contactLinksSchema = z.array(contactLinkSchema);

export const ownerContactLinkSchema = contactLinkEditSchema.extend({
  id: z.number().int(),
});

export type OwnerContactLink = z.infer<typeof ownerContactLinkSchema>;

export const ownerContactLinksSchema = z.array(ownerContactLinkSchema);

export const contactLinksSaveSchema = z.object({
  links: ownerContactLinksSchema,
  refreshed: z.boolean(),
});

// * Every id of an ordered list, in the new order.
export const orderSchema = z.object({
  ids: z.array(z.number().int()),
});

// ! Vercel refuses request bodies over 4.5 MB, so the limit leaves room for the rest of the form.
export const maxUploadMegabytes = 4;

// * A Simple Icons logo is drawn from its path, and an uploaded one is loaded from its address.
export const iconSchema = z.union([
  z.object({ path: z.string() }),
  z.object({ url: z.string() }),
]);

export type Icon = z.infer<typeof iconSchema>;

// * The icon file of a technology travels beside these fields, so it is not among them.
export const technologyEditSchema = z.object({
  name: requiredText,
  simpleIcon: z.string().optional(),
});

export type TechnologyEdit = z.infer<typeof technologyEditSchema>;

const technologySchema = z.object({
  id: z.number().int(),
  name: z.string(),
  icon: iconSchema,
});

export type Technology = z.infer<typeof technologySchema>;

export const ownerTechnologySchema = technologySchema.extend({
  simpleIcon: z.string().nullable(),
  // * The names of the skill groups and Company work that hold it. A technology in use cannot be deleted.
  usedIn: z.array(z.string()),
});

export type OwnerTechnology = z.infer<typeof ownerTechnologySchema>;

export const ownerTechnologiesSchema = z.array(ownerTechnologySchema);

export const technologiesSaveSchema = z.object({
  technologies: ownerTechnologiesSchema,
  refreshed: z.boolean(),
});

export const simpleIconsSchema = z.array(
  z.object({ slug: z.string(), title: z.string(), path: z.string() })
);

// * What visitors read: the visible skill groups, each with its visible technologies in order.
export const skillsSchema = z.array(
  z.object({
    id: z.number().int(),
    name: z.string(),
    technologies: z.array(technologySchema),
  })
);

// * The technologies of the visible skill groups, each listed once.
export const technologyStripSchema = z.array(technologySchema);

export const skillGroupEditSchema = z.object({
  name: requiredText,
  hidden: z.boolean(),
  // * In the order shown.
  technologies: z
    .array(z.object({ id: z.number().int(), hidden: z.boolean() }))
    .refine(
      technologies =>
        new Set(technologies.map(({ id }) => id)).size === technologies.length,
      'A technology is listed twice'
    ),
});

export type SkillGroupEdit = z.infer<typeof skillGroupEditSchema>;

export const ownerSkillGroupSchema = skillGroupEditSchema.extend({
  id: z.number().int(),
});

export type OwnerSkillGroup = z.infer<typeof ownerSkillGroupSchema>;

export const ownerSkillGroupsSchema = z.array(ownerSkillGroupSchema);

export const skillGroupsSaveSchema = z.object({
  groups: ownerSkillGroupsSchema,
  refreshed: z.boolean(),
});

// * A month as `<input type="month">` writes it.
const month = z
  .string()
  .regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Enter a month as YYYY-MM');

// * The logo is a file, so it is not among them. An empty string leaves an optional field out.
export const roleEditSchema = z
  .object({
    organisation: requiredText,
    title: requiredText,
    startMonth: month,
    endMonth: z.union([z.literal(''), month], 'Enter a month as YYYY-MM'),
    url: z
      .string()
      .trim()
      .pipe(z.union([z.literal(''), webAddress], 'Enter a web address')),
    summary: z.string().trim(),
    hidden: z.boolean(),
  })
  .refine(role => !role.endMonth || role.endMonth >= role.startMonth, {
    path: ['endMonth'],
    message: 'The end month is before the start month',
  });

export type RoleEdit = z.infer<typeof roleEditSchema>;

const companyWorkLink = z.object({
  label: requiredText,
  url: z.string().trim().pipe(webAddress),
});

const pointEdit = z.object({
  label: requiredText,
  text: requiredText,
  hidden: z.boolean(),
});

// * Everything here is public: what a product does and the author's part, never employer internals.
export const companyWorkEditSchema = z.object({
  roleId: z.number().int(),
  name: requiredText,
  summary: requiredText,
  // * Points, technologies and links are in the order shown.
  points: z.array(pointEdit),
  technologyIds: z
    .array(z.number().int())
    .refine(
      ids => new Set(ids).size === ids.length,
      'A technology is listed twice'
    ),
  links: z.array(companyWorkLink),
  hidden: z.boolean(),
});

export type CompanyWorkEdit = z.infer<typeof companyWorkEditSchema>;

const companyWorkSchema = z.object({
  id: z.number().int(),
  name: z.string(),
  summary: z.string(),
  points: z.array(z.object({ label: z.string(), text: z.string() })),
  technologies: z.array(z.object({ id: z.number().int(), name: z.string() })),
  links: z.array(z.object({ label: z.string(), url: z.string() })),
});

export const ownerCompanyWorkSchema = companyWorkEditSchema.extend({
  id: z.number().int(),
});

export type OwnerCompanyWork = z.infer<typeof ownerCompanyWorkSchema>;

export const ownerCompanyWorkListSchema = z.array(ownerCompanyWorkSchema);

export const companyWorkSaveSchema = z.object({
  companyWork: ownerCompanyWorkListSchema,
  refreshed: z.boolean(),
});

const roleSchema = z.object({
  id: z.number().int(),
  organisation: z.string(),
  title: z.string(),
  startMonth: z.string(),
  // * Absent while the Role is still held.
  endMonth: z.string().nullable(),
  url: z.string().nullable(),
  logo: z.string().nullable(),
  summary: z.string(),
});

export type Role = z.infer<typeof roleSchema>;

// * A Role with any Company work here is shown in full.
export const rolesSchema = z.array(
  roleSchema.extend({ companyWork: z.array(companyWorkSchema) })
);

// * The first visible Role without an end month, or null. Hiding a Section does not change it.
export const currentRoleSchema = roleSchema
  .pick({ organisation: true, title: true })
  .nullable();

export const ownerRoleSchema = roleSchema.extend({ hidden: z.boolean() });

export type OwnerRole = z.infer<typeof ownerRoleSchema>;

export const ownerRolesSchema = z.array(ownerRoleSchema);

export const rolesSaveSchema = z.object({
  roles: ownerRolesSchema,
  refreshed: z.boolean(),
});

const personalProjectLinkEditSchema = z.object({
  label: requiredText,
  // ! Limited to web addresses, so that no `javascript:` link can reach the public page.
  url: z.string().trim().pipe(webAddress),
  hidden: z.boolean(),
});

export const personalProjectEditSchema = z.object({
  name: requiredText,
  summary: requiredText,
  hidden: z.boolean(),
  // * In the order shown.
  links: z.array(personalProjectLinkEditSchema),
});

export type PersonalProjectEdit = z.infer<typeof personalProjectEditSchema>;

export const personalProjectsSchema = z.array(
  z.object({
    id: z.number().int(),
    name: z.string(),
    summary: z.string(),
    links: z.array(personalProjectLinkEditSchema.omit({ hidden: true })),
  })
);

export const ownerPersonalProjectSchema = personalProjectEditSchema.extend({
  id: z.number().int(),
});

export type OwnerPersonalProject = z.infer<typeof ownerPersonalProjectSchema>;

export const ownerPersonalProjectsSchema = z.array(ownerPersonalProjectSchema);

export const personalProjectsSaveSchema = z.object({
  projects: ownerPersonalProjectsSchema,
  refreshed: z.boolean(),
});

// * A date is as precise as the Owner knows it: a year, or a month.
const yearOrMonth = z
  .string()
  .regex(
    /^\d{4}(-(0[1-9]|1[0-2]))?$/,
    'Enter a year as YYYY or a month as YYYY-MM'
  );

const optionalWebAddress = z
  .string()
  .trim()
  .pipe(z.union([z.literal(''), webAddress], 'Enter a web address'));

// * When only one side names a month, the two are compared by year.
const endsBeforeStart = (start: string, end: string) => {
  const shared = Math.min(start.length, end.length);
  return end.slice(0, shared) < start.slice(0, shared);
};

export const educationEditSchema = z
  .object({
    title: requiredText,
    institution: requiredText,
    url: optionalWebAddress,
    startDate: yearOrMonth,
    // * Empty while the studies go on.
    endDate: z.union(
      [z.literal(''), yearOrMonth],
      'Enter a year as YYYY or a month as YYYY-MM'
    ),
    hidden: z.boolean(),
  })
  .refine(
    ({ startDate, endDate }) =>
      !endDate || !endsBeforeStart(startDate, endDate),
    { path: ['endDate'], message: 'The end is before the start' }
  );

export type EducationEdit = z.infer<typeof educationEditSchema>;

const educationSchema = z.object({
  id: z.number().int(),
  title: z.string(),
  institution: z.string(),
  url: z.string().nullable(),
  startDate: z.string(),
  endDate: z.string().nullable(),
});

export type Education = z.infer<typeof educationSchema>;

export const educationListSchema = z.array(educationSchema);

export const ownerEducationSchema = educationSchema.extend({
  hidden: z.boolean(),
});

export type OwnerEducation = z.infer<typeof ownerEducationSchema>;

export const ownerEducationListSchema = z.array(ownerEducationSchema);

export const educationSaveSchema = z.object({
  education: ownerEducationListSchema,
  refreshed: z.boolean(),
});

export const achievementEditSchema = z.object({
  title: requiredText,
  organisation: requiredText,
  url: optionalWebAddress,
  date: yearOrMonth,
  hidden: z.boolean(),
});

export type AchievementEdit = z.infer<typeof achievementEditSchema>;

const achievementSchema = z.object({
  id: z.number().int(),
  title: z.string(),
  organisation: z.string(),
  url: z.string().nullable(),
  date: z.string(),
});

export type Achievement = z.infer<typeof achievementSchema>;

export const achievementsSchema = z.array(achievementSchema);

export const ownerAchievementSchema = achievementSchema.extend({
  hidden: z.boolean(),
});

export type OwnerAchievement = z.infer<typeof ownerAchievementSchema>;

export const ownerAchievementsSchema = z.array(ownerAchievementSchema);

export const achievementsSaveSchema = z.object({
  achievements: ownerAchievementsSchema,
  refreshed: z.boolean(),
});

// * The header and technology strip are not Sections: they stay at the top of the page.
export const sectionKeySchema = z.enum([
  'current-roles',
  'other-roles',
  'personal-projects',
  'skills',
  'education',
  'achievements',
]);

export type SectionKey = z.infer<typeof sectionKeySchema>;

// * What visitors read: the visible Sections, in the Owner's order.
export const sectionsSchema = z.array(sectionKeySchema);

export const sectionEditSchema = z.object({ hidden: z.boolean() });

export const sectionOrderSchema = z.object({
  keys: z
    .array(sectionKeySchema)
    .refine(
      keys =>
        keys.length === sectionKeySchema.options.length &&
        new Set(keys).size === keys.length,
      'Every Section is named once'
    ),
});

export const ownerSectionsSchema = z.array(
  sectionEditSchema.extend({ key: sectionKeySchema })
);

export type OwnerSection = z.infer<typeof ownerSectionsSchema>[number];

export const sectionsSaveSchema = z.object({
  sections: ownerSectionsSchema,
  refreshed: z.boolean(),
});

// * Everything the Owner has entered, hidden Entries included. Each list is in its shown order.
export const exportSchema = z.object({
  profile: profileSchema.nullable(),
  contactLinks: ownerContactLinksSchema,
  sections: ownerSectionsSchema,
  roles: ownerRolesSchema,
  companyWork: ownerCompanyWorkListSchema,
  personalProjects: ownerPersonalProjectsSchema,
  // * Skill groups and Company work point to these by id.
  technologies: z.array(
    z.object({
      id: z.number().int(),
      name: z.string(),
      simpleIcon: z.string().nullable(),
      iconUrl: z.string().nullable(),
    })
  ),
  skillGroups: ownerSkillGroupsSchema,
  education: ownerEducationListSchema,
  achievements: ownerAchievementsSchema,
});

// * Names what a save changed. The API sends it and the site's cache is tagged with it.
export type CacheTag =
  | 'profile'
  | 'contact-links'
  | 'sections'
  | 'skills'
  | 'roles'
  | 'personal-projects'
  | 'education'
  | 'achievements';
