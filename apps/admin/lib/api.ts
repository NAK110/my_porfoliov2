import { ownerSchema } from '@portfolio/contracts';
import { createAuthClient } from 'better-auth/client';

const apiUrl = process.env.NEXT_PUBLIC_API_URL!;

export const authClient = createAuthClient({ baseURL: apiUrl });

export class ApiError extends Error {
  constructor(readonly status: number) {
    super(`The API answered ${status}`);
  }
}

export async function getOwner() {
  const response = await fetch(`${apiUrl}/owner/me`, {
    credentials: 'include',
  });
  if (!response.ok) throw new ApiError(response.status);
  return ownerSchema.parse(await response.json());
}
