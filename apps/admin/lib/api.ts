import {
  contactLinksSaveSchema,
  ownerContactLinksSchema,
  ownerSchema,
  profileSaveSchema,
  profileSchema,
  rejectionSchema,
  type ContactLinkEdit,
  type ProfileEdit,
} from '@portfolio/contracts';
import { createAuthClient } from 'better-auth/client';

const apiUrl = process.env.NEXT_PUBLIC_API_URL!;

export const authClient = createAuthClient({ baseURL: apiUrl });

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly fields: Record<string, string> = {}
  ) {
    super(`The API answered ${status}`);
  }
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
    throw new ApiError(response.status, rejection.data?.fields);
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
