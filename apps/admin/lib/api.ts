import {
  companyWorkSaveSchema,
  ownerCompanyWorkListSchema,
  type CompanyWorkEdit,
  achievementsSaveSchema,
  contactLinksSaveSchema,
  educationSaveSchema,
  ownerAchievementsSchema,
  ownerEducationListSchema,
  type AchievementEdit,
  type EducationEdit,
  ownerSkillGroupsSchema,
  ownerSectionsSchema,
  sectionsSaveSchema,
  type SectionKey,
  ownerTechnologiesSchema,
  simpleIconsSchema,
  skillGroupsSaveSchema,
  technologiesSaveSchema,
  ownerContactLinksSchema,
  ownerSchema,
  profileSaveSchema,
  profileSchema,
  rejectionSchema,
  ownerPersonalProjectsSchema,
  personalProjectsSaveSchema,
  ownerRolesSchema,
  rolesSaveSchema,
  type RoleEdit,
  type ContactLinkEdit,
  type PersonalProjectEdit,
  type ProfileEdit,
  type SkillGroupEdit,
  type TechnologyEdit,
} from '@portfolio/contracts';
import { createAuthClient } from 'better-auth/client';

const apiUrl = process.env.NEXT_PUBLIC_API_URL!;

export const authClient = createAuthClient({ baseURL: apiUrl });

// * Opened by the browser itself, which sends the session cookie and saves the file.
export const exportUrl = `${apiUrl}/owner/export`;

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly fields: Record<string, string> = {},
    readonly reason?: string
  ) {
    super(`The API answered ${status}`);
  }
}

export function sessionEnded(error: Error) {
  return error instanceof ApiError && [401, 403].includes(error.status);
}

// * The cookie is only sent across origins when credentials are included.
async function request(path: string, init?: RequestInit) {
  const response = await fetch(`${apiUrl}${path}`, {
    ...init,
    credentials: 'include',
  });
  if (!response.ok) {
    const rejection = rejectionSchema.safeParse(
      await response.json().catch(() => null)
    );
    throw new ApiError(
      response.status,
      rejection.data?.fields,
      rejection.data?.error
    );
  }
  return response.json();
}

export async function getOwner() {
  return ownerSchema.parse(await request('/owner/me'));
}

export async function getProfile() {
  return profileSchema.parse(await request('/profile'));
}

export async function saveProfile(edit: ProfileEdit) {
  return profileSaveSchema.parse(
    await request('/owner/profile', {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(edit),
    })
  );
}

export async function uploadProfileFile(
  field: 'portrait' | 'resume',
  file: File
) {
  const body = new FormData();
  body.append('file', file);
  return profileSaveSchema.parse(
    await request(`/owner/profile/${field}`, { method: 'PUT', body })
  );
}

export async function getContactLinks() {
  return ownerContactLinksSchema.parse(await request('/owner/contact-links'));
}

async function changeContactLinks(
  method: 'POST' | 'PUT' | 'DELETE',
  path = '',
  body?: object
) {
  return contactLinksSaveSchema.parse(
    await request(`/owner/contact-links${path}`, {
      method,
      headers: { 'content-type': 'application/json' },
      body: body && JSON.stringify(body),
    })
  );
}

export const addContactLink = (link: ContactLinkEdit) =>
  changeContactLinks('POST', '', link);

export const saveContactLink = (id: number, link: ContactLinkEdit) =>
  changeContactLinks('PUT', `/${id}`, link);

export const deleteContactLink = (id: number) =>
  changeContactLinks('DELETE', `/${id}`);

export const orderContactLinks = (ids: number[]) =>
  changeContactLinks('PUT', '/order', { ids });

export async function getSections() {
  return ownerSectionsSchema.parse(await request('/owner/sections'));
}

async function changeSections(path: string, body: object) {
  return sectionsSaveSchema.parse(
    await request(`/owner/sections/${path}`, {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    })
  );
}

export const hideSection = (key: SectionKey, hidden: boolean) =>
  changeSections(key, { hidden });

export const orderSections = (keys: SectionKey[]) =>
  changeSections('order', { keys });

export async function searchSimpleIcons(search: string) {
  return simpleIconsSchema.parse(
    await request(`/owner/simple-icons?search=${encodeURIComponent(search)}`)
  );
}

export async function getTechnologies() {
  return ownerTechnologiesSchema.parse(await request('/owner/technologies'));
}

export type TechnologyInput = TechnologyEdit & { file: File | null };

// * Always a form, because an uploaded icon travels with the name.
async function sendTechnology(
  method: 'POST' | 'PUT',
  path: string,
  { name, simpleIcon, file }: TechnologyInput
) {
  const body = new FormData();
  body.append('name', name);
  if (simpleIcon) body.append('simpleIcon', simpleIcon);
  if (file) body.append('file', file);
  return technologiesSaveSchema.parse(
    await request(`/owner/technologies${path}`, { method, body })
  );
}

export const addTechnology = (technology: TechnologyInput) =>
  sendTechnology('POST', '', technology);

export const saveTechnology = (id: number, technology: TechnologyInput) =>
  sendTechnology('PUT', `/${id}`, technology);

export const deleteTechnology = async (id: number) =>
  technologiesSaveSchema.parse(
    await request(`/owner/technologies/${id}`, { method: 'DELETE' })
  );

export async function getSkillGroups() {
  return ownerSkillGroupsSchema.parse(await request('/owner/skill-groups'));
}

async function changeSkillGroups(
  method: 'POST' | 'PUT' | 'DELETE',
  path = '',
  body?: object
) {
  return skillGroupsSaveSchema.parse(
    await request(`/owner/skill-groups${path}`, {
      method,
      headers: { 'content-type': 'application/json' },
      body: body && JSON.stringify(body),
    })
  );
}

export const addSkillGroup = (group: SkillGroupEdit) =>
  changeSkillGroups('POST', '', group);

export const saveSkillGroup = (id: number, group: SkillGroupEdit) =>
  changeSkillGroups('PUT', `/${id}`, group);

export const deleteSkillGroup = (id: number) =>
  changeSkillGroups('DELETE', `/${id}`);

export const orderSkillGroups = (ids: number[]) =>
  changeSkillGroups('PUT', '/order', { ids });

export async function getRoles() {
  return ownerRolesSchema.parse(await request('/owner/roles'));
}

async function changeRoles(
  method: 'POST' | 'PUT' | 'DELETE',
  path = '',
  body?: object
) {
  return rolesSaveSchema.parse(
    await request(`/owner/roles${path}`, {
      method,
      headers: { 'content-type': 'application/json' },
      body: body && JSON.stringify(body),
    })
  );
}

export const addRole = (role: RoleEdit) => changeRoles('POST', '', role);

export const saveRole = (id: number, role: RoleEdit) =>
  changeRoles('PUT', `/${id}`, role);

export const deleteRole = (id: number) => changeRoles('DELETE', `/${id}`);

export const orderRoles = (ids: number[]) =>
  changeRoles('PUT', '/order', { ids });

export async function uploadRoleLogo(id: number, file: File) {
  const body = new FormData();
  body.append('file', file);
  return rolesSaveSchema.parse(
    await request(`/owner/roles/${id}/logo`, { method: 'PUT', body })
  );
}

export const removeRoleLogo = (id: number) =>
  changeRoles('DELETE', `/${id}/logo`);

export async function getPersonalProjects() {
  return ownerPersonalProjectsSchema.parse(
    await request('/owner/personal-projects')
  );
}

async function changePersonalProjects(
  method: 'POST' | 'PUT' | 'DELETE',
  path = '',
  body?: object
) {
  return personalProjectsSaveSchema.parse(
    await request(`/owner/personal-projects${path}`, {
      method,
      headers: { 'content-type': 'application/json' },
      body: body && JSON.stringify(body),
    })
  );
}

export const addPersonalProject = (project: PersonalProjectEdit) =>
  changePersonalProjects('POST', '', project);

export const savePersonalProject = (id: number, project: PersonalProjectEdit) =>
  changePersonalProjects('PUT', `/${id}`, project);

export const deletePersonalProject = (id: number) =>
  changePersonalProjects('DELETE', `/${id}`);

export const orderPersonalProjects = (ids: number[]) =>
  changePersonalProjects('PUT', '/order', { ids });

export async function getCompanyWork() {
  return ownerCompanyWorkListSchema.parse(await request('/owner/company-work'));
}

async function changeCompanyWork(
  method: 'POST' | 'PUT' | 'DELETE',
  path = '',
  body?: object
) {
  return companyWorkSaveSchema.parse(
    await request(`/owner/company-work${path}`, {
      method,
      headers: { 'content-type': 'application/json' },
      body: body && JSON.stringify(body),
    })
  );
}

export const addCompanyWork = (work: CompanyWorkEdit) =>
  changeCompanyWork('POST', '', work);

export const saveCompanyWork = (id: number, work: CompanyWorkEdit) =>
  changeCompanyWork('PUT', `/${id}`, work);

export const deleteCompanyWork = (id: number) =>
  changeCompanyWork('DELETE', `/${id}`);

export const orderCompanyWork = (ids: number[]) =>
  changeCompanyWork('PUT', '/order', { ids });

export async function getEducation() {
  return ownerEducationListSchema.parse(await request('/owner/education'));
}

async function changeEducation(
  method: 'POST' | 'PUT' | 'DELETE',
  path = '',
  body?: object
) {
  return educationSaveSchema.parse(
    await request(`/owner/education${path}`, {
      method,
      headers: { 'content-type': 'application/json' },
      body: body && JSON.stringify(body),
    })
  );
}

export const addEducation = (entry: EducationEdit) =>
  changeEducation('POST', '', entry);

export const saveEducation = (id: number, entry: EducationEdit) =>
  changeEducation('PUT', `/${id}`, entry);

export const deleteEducation = (id: number) =>
  changeEducation('DELETE', `/${id}`);

export const orderEducation = (ids: number[]) =>
  changeEducation('PUT', '/order', { ids });

export async function getAchievements() {
  return ownerAchievementsSchema.parse(await request('/owner/achievements'));
}

async function changeAchievements(
  method: 'POST' | 'PUT' | 'DELETE',
  path = '',
  body?: object
) {
  return achievementsSaveSchema.parse(
    await request(`/owner/achievements${path}`, {
      method,
      headers: { 'content-type': 'application/json' },
      body: body && JSON.stringify(body),
    })
  );
}

export const addAchievement = (entry: AchievementEdit) =>
  changeAchievements('POST', '', entry);

export const saveAchievement = (id: number, entry: AchievementEdit) =>
  changeAchievements('PUT', `/${id}`, entry);

export const deleteAchievement = (id: number) =>
  changeAchievements('DELETE', `/${id}`);

export const orderAchievements = (ids: number[]) =>
  changeAchievements('PUT', '/order', { ids });
