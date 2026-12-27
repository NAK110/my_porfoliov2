import type { z } from 'zod';

export function fieldErrors(error: z.ZodError) {
  return Object.fromEntries(
    error.issues
      .filter(issue => issue.path.length > 0)
      .map(issue => [issue.path.join('.'), issue.message])
  );
}
