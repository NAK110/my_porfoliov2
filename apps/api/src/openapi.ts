import {
  extendZodWithOpenApi,
  OpenApiGeneratorV31,
  OpenAPIRegistry,
  type RouteConfig,
} from '@asteasolutions/zod-to-openapi';
import * as contracts from '@portfolio/contracts';
import { z } from 'zod';

extendZodWithOpenApi(z);

// * The paths of every module's routes, described with the schemas that validate them.
// * Better Auth's own routes under /api/auth are left to its documentation.
const registry = new OpenAPIRegistry();

registry.registerComponent('securitySchemes', 'session', {
  type: 'apiKey',
  in: 'cookie',
  name: 'better-auth.session_token',
});

type Method = RouteConfig['method'];

type Operation = {
  body?: z.ZodType;
  form?: z.ZodType;
  answers?: z.ZodType;
  status?: number;
  query?: z.ZodObject;
};

const json = (schema: z.ZodType) => ({
  content: { 'application/json': { schema } },
});

const refusal = (description: string) => ({
  description,
  ...json(contracts.rejectionSchema),
});

function describe(
  method: Method,
  path: string,
  { body, form, answers, status = 200, query }: Operation
) {
  const owner = path.startsWith('/owner');
  const names = [...path.matchAll(/\{(\w+)\}/g)].map(match => match[1]!);
  const params = names.length
    ? z.object(Object.fromEntries(names.map(name => [name, z.string()])))
    : undefined;
  registry.registerPath({
    method,
    path,
    tags: [path.split('/')[owner ? 2 : 1]!],
    security: owner ? [{ session: [] }] : undefined,
    request: {
      params,
      query,
      body: body
        ? json(body)
        : form && { content: { 'multipart/form-data': { schema: form } } },
    },
    responses: {
      [status]: { description: 'Success', ...(answers && json(answers)) },
      ...((body || form) && { 400: refusal('The request is not accepted') }),
      ...(params && { 404: refusal('No such Entry or Section') }),
      ...(owner && {
        401: refusal('Not signed in'),
        403: refusal('Not the Owner'),
      }),
      429: refusal('Too many requests'),
    },
  });
}

function entries(
  path: string,
  edit: z.ZodType,
  list: z.ZodType,
  saved: z.ZodType
) {
  describe('get', path, { answers: list });
  describe('post', path, { body: edit, answers: saved, status: 201 });
  describe('put', `${path}/order`, {
    body: contracts.orderSchema,
    answers: saved,
  });
  describe('put', `${path}/{id}`, { body: edit, answers: saved });
  describe('delete', `${path}/{id}`, { answers: saved });
}

for (const [path, answers] of [
  ['/profile', contracts.profileSchema],
  ['/sections', contracts.sectionsSchema],
  ['/contact-links', contracts.contactLinksSchema],
  ['/skills', contracts.skillsSchema],
  ['/technology-strip', contracts.technologyStripSchema],
  ['/roles', contracts.rolesSchema],
  ['/current-role', contracts.currentRoleSchema],
  ['/personal-projects', contracts.personalProjectsSchema],
  ['/education', contracts.educationListSchema],
  ['/achievements', contracts.achievementsSchema],
] as const) {
  describe('get', path, { answers });
}

const upload = z.object({ file: z.string().openapi({ format: 'binary' }) });

describe('get', '/health', { answers: z.object({ status: z.literal('ok') }) });
describe('get', '/owner/me', { answers: contracts.ownerSchema });
describe('get', '/owner/export', { answers: contracts.exportSchema });

describe('put', '/owner/profile', {
  body: contracts.profileEditSchema,
  answers: contracts.profileSaveSchema,
});
for (const path of ['/owner/profile/portrait', '/owner/profile/resume']) {
  describe('put', path, {
    form: upload,
    answers: contracts.profileSaveSchema,
  });
}

describe('get', '/owner/sections', { answers: contracts.ownerSectionsSchema });
describe('put', '/owner/sections/order', {
  body: contracts.sectionOrderSchema,
  answers: contracts.sectionsSaveSchema,
});
describe('put', '/owner/sections/{key}', {
  body: contracts.sectionEditSchema,
  answers: contracts.sectionsSaveSchema,
});

entries(
  '/owner/contact-links',
  contracts.contactLinkEditSchema,
  contracts.ownerContactLinksSchema,
  contracts.contactLinksSaveSchema
);
entries(
  '/owner/skill-groups',
  contracts.skillGroupEditSchema,
  contracts.ownerSkillGroupsSchema,
  contracts.skillGroupsSaveSchema
);
entries(
  '/owner/roles',
  contracts.roleEditSchema,
  contracts.ownerRolesSchema,
  contracts.rolesSaveSchema
);
describe('put', '/owner/roles/{id}/logo', {
  form: upload,
  answers: contracts.rolesSaveSchema,
});
describe('delete', '/owner/roles/{id}/logo', {
  answers: contracts.rolesSaveSchema,
});
entries(
  '/owner/company-work',
  contracts.companyWorkEditSchema,
  contracts.ownerCompanyWorkListSchema,
  contracts.companyWorkSaveSchema
);
entries(
  '/owner/personal-projects',
  contracts.personalProjectEditSchema,
  contracts.ownerPersonalProjectsSchema,
  contracts.personalProjectsSaveSchema
);
entries(
  '/owner/education',
  contracts.educationEditSchema,
  contracts.ownerEducationListSchema,
  contracts.educationSaveSchema
);
entries(
  '/owner/achievements',
  contracts.achievementEditSchema,
  contracts.ownerAchievementsSchema,
  contracts.achievementsSaveSchema
);

describe('get', '/owner/simple-icons', {
  query: z.object({ search: z.string().optional() }),
  answers: contracts.simpleIconsSchema,
});

// * An icon is either a Simple Icons identifier or an uploaded image.
const technologyForm = contracts.technologyEditSchema.extend({
  file: upload.shape.file.optional(),
});
describe('get', '/owner/technologies', {
  answers: contracts.ownerTechnologiesSchema,
});
describe('post', '/owner/technologies', {
  form: technologyForm,
  answers: contracts.technologiesSaveSchema,
  status: 201,
});
describe('put', '/owner/technologies/{id}', {
  form: technologyForm,
  answers: contracts.technologiesSaveSchema,
});
describe('delete', '/owner/technologies/{id}', {
  answers: contracts.technologiesSaveSchema,
});

export const openApiDocument = new OpenApiGeneratorV31(
  registry.definitions
).generateDocument({
  openapi: '3.1.0',
  info: { title: 'Portfolio API', version: '0.1.0' },
});
