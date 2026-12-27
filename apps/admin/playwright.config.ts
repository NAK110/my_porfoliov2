import { defineConfig, devices } from '@playwright/test';
import { apiUrl, portalUrl, siteUrl } from './e2e/urls';

const secret = 'e2e-revalidate-secret';

export default defineConfig({
  testDir: './e2e',
  // * The Portal has to work on a phone, so the browser test runs as one.
  projects: [{ name: 'phone', use: devices['Pixel 7'] }],
  // * Started in this order: the site's build reads the Profile from the API.
  webServer: [
    {
      command: 'pnpm --filter api e2e:server',
      url: `${apiUrl}/profile`,
      env: {
        PORT: new URL(apiUrl).port,
        PORTAL_URL: portalUrl,
        SITE_URL: siteUrl,
        REVALIDATE_SECRET: secret,
      },
      timeout: 180_000,
    },
    {
      command: `pnpm --filter web build && pnpm --filter web exec next start -p ${new URL(siteUrl).port}`,
      url: siteUrl,
      env: {
        API_URL: apiUrl,
        FILES_URL: `${apiUrl}/files`,
        REVALIDATE_SECRET: secret,
      },
      timeout: 180_000,
    },
    {
      command: `pnpm --filter admin build && pnpm --filter admin exec next start -p ${new URL(portalUrl).port}`,
      url: portalUrl,
      env: { NEXT_PUBLIC_API_URL: apiUrl, NEXT_PUBLIC_SITE_URL: siteUrl },
      timeout: 180_000,
    },
  ],
});
