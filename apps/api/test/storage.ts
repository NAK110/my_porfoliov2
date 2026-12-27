import type { FileStorage } from '../src/shared/storage';

export const filesUrl = 'https://files.test';

// * Stands in for R2, and records what it receives.
export function fakeStorage() {
  const stored: { key: string; body: Buffer; contentType: string }[] = [];
  const storage: FileStorage = {
    async put(key, body, contentType) {
      stored.push({ key, body, contentType });
      return `${filesUrl}/${key}`;
    },
  };
  return { ...storage, stored };
}
