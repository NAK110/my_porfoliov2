import { createApp } from './app';
import { createDb } from './shared/db';
import { requireEnv } from './shared/env';

const port = Number(process.env.PORT ?? 4000);

createApp(createDb(requireEnv('DATABASE_URL'))).listen(port, () => {
  console.log(`API listening on http://localhost:${port}`);
});
