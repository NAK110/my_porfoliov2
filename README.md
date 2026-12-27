# My portfolio

I'm a full-stack developer in Phnom Penh, Cambodia. This repository is the source of my portfolio, a single page covering my work, projects, skills and education.

**[vathanakkosal.site](https://www.vathanakkosal.site)** · [Résumé](https://www.vathanakkosal.site/resume.pdf) · [LinkedIn](https://www.linkedin.com/in/kosal-vathanak-446230283/) · [Telegram](https://t.me/vathanakkosal)

## Stack

- Next.js 16 with the App Router and Cache Components
- React 19 and TypeScript
- Tailwind CSS 4, with shadcn/ui on Base UI
- Express 5, Prisma 7 and PostgreSQL for the API, with Zod schemas shared between the API and the site
- pnpm workspaces and Turborepo
- Better Auth for the Portal's GitHub sign-in
- TanStack Query and TanStack Form in the Portal
- Vitest, Supertest and Testcontainers for API tests, Playwright for one browser test
- Oxlint, Prettier, Husky and `lint-staged`

## How it works

- The Profile and contact links live in PostgreSQL. The site reads them from the API when it builds, then refreshes them hourly. When the Owner saves in the Portal, the API tells the site to refresh at once. The rest of the content is still typed data in [`apps/web/lib/content.ts`](apps/web/lib/content.ts).
- The Owner uploads the portrait and résumé in the Portal. The API checks each file's content and stores it in Cloudflare R2 under a new address. `/resume.pdf` on the site serves the current résumé.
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

The site runs at `http://localhost:3000`, the Portal at `http://localhost:3001` and the API at `http://localhost:4000`.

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
  lib/             page content and utilities
  public/          logos and favicons
apps/admin/        the Portal, where the Owner edits content
apps/api/          the API
  prisma/          database schema and migrations
  src/modules/     one folder per domain, see docs/adr/0004
  src/shared/      database client, file storage and environment
  seed-assets/     the portrait and résumé that the seed script uploads
  test/            tests over HTTP against a real PostgreSQL
packages/contracts/  request and response schemas
docs/adr/          architecture decisions
docs/agents/       instructions for coding agents
GLOSSARY.md        terms used for the content
```

To add a shadcn component, run `pnpm dlx shadcn@latest add <name>` in `apps/web`.

## Editing content

- Edit the Profile, portrait, résumé and contact links in the Portal.
- Change the rest of the text and dates in [`apps/web/lib/content.ts`](apps/web/lib/content.ts).
- The seed script fills only what is missing, so it does not overwrite your edits.
- A new skill needs an entry in the icon map in [`apps/web/components/tech-marquee.tsx`](apps/web/components/tech-marquee.tsx). Without one it shows as text only.
- The résumé is a separate file. Upload a new one when the content changes.
- Company work describes what a product does, my part and the tech stack. It leaves out business rules and infrastructure details.
