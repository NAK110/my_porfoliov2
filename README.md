# My portfolio

I'm a full-stack developer in Phnom Penh, Cambodia. This repository is the source of my portfolio, a single page covering my work, projects, skills and education.

**[kosalvathanak.vercel.app](https://kosalvathanak.vercel.app)** · [Résumé](public/resume.pdf) · [LinkedIn](https://www.linkedin.com/in/kosal-vathanak-446230283/) · [Telegram](https://t.me/vathanakkosal)

## Stack

- Next.js 16 with the App Router and Cache Components
- React 19 and TypeScript
- Tailwind CSS 4, with shadcn/ui on Base UI
- Oxlint and Prettier

## How it works

- All page content is typed data in [`lib/content.ts`](lib/content.ts). The page, metadata, structured data and social image read from it.
- Dark is the default theme. An inline script applies a saved light choice before the first paint, so the page doesn't flash.
- The technology strip stops scrolling and wraps into a list when the visitor prefers reduced motion.
- The site generates its own [social image](app/opengraph-image.tsx), sitemap, robots file and schema.org `Person` data.
- `/achievements`, a page on the previous version of the site, redirects to the matching section.

## Run locally

You need Node.js 26 and pnpm.

```bash
pnpm install
pnpm dev
```

The site runs at `http://localhost:3000`.

To show the Email button, add this to `.env.local`:

```bash
NEXT_PUBLIC_CONTACT_EMAIL=you@example.com
```

## Scripts

| Command          | What it does                     |
| ---------------- | -------------------------------- |
| `pnpm dev`       | Starts the development server    |
| `pnpm build`     | Builds for production            |
| `pnpm start`     | Serves the production build      |
| `pnpm lint`      | Runs Oxlint                      |
| `pnpm lint:fix`  | Fixes what Oxlint can            |
| `pnpm typecheck` | Generates route types, runs `tsc` |
| `pnpm format`    | Formats files with Prettier      |

Run `pnpm lint` and `pnpm typecheck` before committing.

## Project layout

```text
app/          page, layout, global styles, social image, sitemap, robots
components/   theme toggle, technology strip, social icons, ui/ primitives
lib/          page content and utilities
public/       portrait, résumé, favicons
docs/agents/  instructions for coding agents
GLOSSARY.md   terms used for the content
```

## Editing content

- Change text, links and dates in [`lib/content.ts`](lib/content.ts).
- A new skill needs an entry in the icon map in [`components/tech-marquee.tsx`](components/tech-marquee.tsx). Without one it shows as text only.
- `public/resume.pdf` is a separate file. Update it when the content changes.
- Company work describes what a product does, my part and the tech stack. It leaves out business rules and infrastructure details.
