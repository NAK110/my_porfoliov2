import { captureException, flush } from '@sentry/node';
import type { ErrorRequestHandler } from 'express';
import { logger } from './logger';

export const handleError: ErrorRequestHandler = async (
  error,
  request,
  response,
  next
) => {
  if (response.headersSent) {
    next(error);
    return;
  }
  // * Express's parsers mark the caller's mistakes with a status, such as for broken JSON.
  if (error.status >= 400 && error.status < 500) {
    response
      .status(error.status)
      .json({ error: 'The request could not be read' });
    return;
  }
  logger.error(
    { err: error, method: request.method, path: request.path },
    'Request failed'
  );
  captureException(error);
  // * Vercel may freeze the function once it has answered, so the report is sent first.
  await flush(2000);
  response.status(500).json({ error: 'Something went wrong' });
};
