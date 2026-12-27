# My portfolio

I'm a full-stack developer in Phnom Penh, Cambodia. This repository is the source of my portfolio, a single page covering my work, projects, skills and education.

**[vathanakkosal.site](https://www.vathanakkosal.site)** · [Résumé](https://www.vathanakkosal.site/resume.pdf) · [LinkedIn](https://www.linkedin.com/in/kosal-vathanak-446230283/) · [Telegram](https://t.me/vathanakkosal)

## Stack

- Next.js 16 with the App Router and Cache Components
- React 19 and TypeScript
- Tailwind CSS 4, with shadcn/ui on Base UI
- Express 5, Prisma 7 and PostgreSQL for the API, with Zod schemas shared between the API and the site
- pnpm workspaces and Turborepo
- zod-to-openapi with Swagger UI, `express-rate-limit`, Pino and Sentry in the API
- Better Auth for the Portal's GitHub sign-in
- TanStack Query and TanStack Form in the Portal
- Vitest, Supertest and Testcontainers for API tests, Playwright for one browser test
- Oxlint, Prettier, Husky and `lint-staged`

## How it works

- All page content lives in PostgreSQL. The site reads it from the API when it builds, then refreshes it hourly. When the Owner saves in the Portal, the API tells the site to refresh at once.
- The Owner uploads the portrait, résumé, logos and icons in the Portal. The API checks each file's content and stores it in Cloudflare R2 under a new address. `/resume.pdf` on the site serves the current résumé.
- If the API is unreachable, the build fails and a running site keeps its last copy.
- Dark is the default theme. An inline script applies a saved light choice before the first paint, so the page doesn't flash.
- The technology strip stops scrolling and wraps into a list when the visitor prefers reduced motion.
- The site generates its own [social image](apps/web/app/opengraph-image.tsx), sitemap, robots file and schema.org `Person` data.
- `/achievements`, a page on the previous version of the site, redirects to the matching section.

## Run locally

You need Node.js 26, pnpm and Docker.

```bash
pnpm install

# * Port 5433 avoids a PostgreSQL that may already be on 5432.
docker run -d --name portfolio-db -p 5433:5432 \
  -e POSTGRES_USER=portfolio -e POSTGRES_PASSWORD=portfolio \
  -e POSTGRES_DB=portfolio postgres:17-alpine

cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env.local
cp apps/admin/.env.example apps/admin/.env.local

# * Before starting, fill in the sign-in settings in apps/api/.env. The file says where each comes from.
# * Set the same REVALIDATE_SECRET in apps/api/.env and apps/web/.env.local.
# * Fill in the R2 settings in apps/api/.env, and set the same FILES_URL in apps/web/.env.local.
pnpm --filter api db:migrate
pnpm --filter api db:seed
pnpm dev
```

The site runs at `http://localhost:3000`, the Portal at `http://localhost:3001` and the API at `http://localhost:4000`. The API's endpoints are listed at `http://localhost:4000/docs`, and as an OpenAPI document at `/openapi.json`.

The API also reads `.env.development` and `.env.production` in `apps/api`. `pnpm dev`, `db:migrate` and `db:seed` use the development file, and `pnpm start` uses the production file. Set `NODE_ENV` to choose the other one, such as `NODE_ENV=production pnpm --filter api db:migrate`. A value in one of these files overrides the same value in `.env`, and a variable set in the shell overrides both.

`SENTRY_DSN` in `apps/api/.env` is optional. When it is set, the API reports unexpected errors to that Sentry project.

To use a hosted database such as a Neon branch, skip `docker run` and set `DATABASE_URL` in `apps/api/.env`.

`pnpm build` needs the API running, so start it first with `pnpm --filter api start`. With that API still running, serve the built site with `pnpm --filter web start`, because `pnpm start` would launch a second API on the same port.

## Scripts

Run these from the repository root.

| Command          | What it does                               |
| ---------------- | ------------------------------------------ |
| `pnpm dev`       | Starts the site, Portal and API            |
| `pnpm build`     | Builds for production                      |
| `pnpm start`     | Starts the API, built site and Portal      |
| `pnpm test`      | Runs the API tests, needs Docker           |
| `pnpm test:e2e`  | Runs the browser test, needs Docker        |
| `pnpm lint`      | Runs Oxlint on the whole repository        |
| `pnpm lint:fix`  | Fixes what Oxlint can                      |
| `pnpm typecheck` | Generates route types, runs `tsc`          |
| `pnpm format`    | Formats the whole repository with Prettier |

Before the first `pnpm test:e2e`, install the browser with `pnpm --filter admin exec playwright install chromium`.

On commit, Husky runs `lint-staged`, which lints and formats the staged files. It does not typecheck, so run `pnpm typecheck` yourself.

## Project layout

```text
apps/web/          the public site
  app/             page, layout, global styles, social image, sitemap, robots
  components/      theme toggle, technology strip, social icons, ui/ primitives
  lib/             API readers and utilities
  public/          favicons
apps/admin/        the Portal, where the Owner edits content
apps/api/          the API
  prisma/          database schema and migrations
  src/modules/     one folder per domain, see docs/adr/0004
  src/shared/      database client, file storage and environment
  seed-assets/     the portrait, résumé, logos and icons that the seed script uploads
  test/            tests over HTTP against a real PostgreSQL
packages/contracts/  request and response schemas
docs/adr/          architecture decisions
docs/agents/       instructions for coding agents
GLOSSARY.md        terms used for the content
```

To add a shadcn component, run `pnpm dlx shadcn@latest add <name>` in `apps/web`.

## Editing content

All content is edited in the Portal, the app in `apps/admin`. Run it with `pnpm dev`, open `http://localhost:3001` and sign in with the GitHub account named by `OWNER_GITHUB_ID`. A saved change reaches the site within seconds, without a deploy. If the Portal says the site could not be refreshed, the site picks the change up within an hour.

| Portal panel      | What you edit                                                               |
| ----------------- | --------------------------------------------------------------------------- |
| Profile           | Name, headline, location, introduction, email, page title, portrait, résumé |
| Contact links     | The links in the page header                                                |
| Sections          | The order of the page, and which Sections are hidden                        |
| Roles             | Positions, their dates and logos                                            |
| Company work      | Products built as part of a Role                                            |
| Personal projects | Projects and their links                                                    |
| Technologies      | Each technology's name and icon                                             |
| Skill groups      | The Skills Section, which also fills the technology strip                   |
| Education         | Studies and their periods                                                   |
| Achievements      | Courses and competition results                                             |

- Entries can be reordered, hidden and deleted. A hidden Entry is kept and is not shown to visitors.
- A Role with visible Company work gets its own block. Any other Role is listed under "Other roles".
- **Download all content** saves everything, hidden Entries included, as one JSON file. Files are listed by address. There is no import.
- The résumé is a separate file. Upload a new one when the content changes.
- Company work describes what a product does, my part and the tech stack. It leaves out business rules and infrastructure details.
- The seed script does nothing to a database that already has content, so it never overwrites your edits or restores a list you emptied.
