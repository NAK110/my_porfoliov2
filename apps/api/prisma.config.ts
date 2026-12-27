import { existsSync } from 'node:fs';
import { defineConfig } from 'prisma/config';

// * The first file to set a variable wins, and one already set in the shell beats both.
for (const file of [`.env.${process.env.NODE_ENV ?? 'development'}`, '.env']) {
  if (existsSync(file)) process.loadEnvFile(file);
}

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations' },
  // * Not `env()`: that throws when unset, and `prisma generate` runs on install without a database.
  datasource: { url: process.env.DATABASE_URL },
});
