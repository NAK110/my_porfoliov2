import { rateLimit } from 'express-rate-limit';

// * Counted in memory, so each instance keeps its own count: a basic guard, not a guarantee.
export function limitRequests(requestsPerMinute: number) {
  return rateLimit({
    windowMs: 60_000,
    limit: requestsPerMinute,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { error: 'Too many requests. Wait a minute and try again.' },
  });
}
