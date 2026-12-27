import * as Sentry from '@sentry/node';

// * Without a DSN nothing is started, and reporting an error does nothing.
if (process.env.SENTRY_DSN) {
  Sentry.init({ dsn: process.env.SENTRY_DSN });
}
