import { expect, test, type Page } from '@playwright/test';
import { apiUrl, portalUrl, siteUrl } from './urls';

// * Matches the Owner id in apps/api/test/config.ts.
const ownerGithubId = '1001';

async function signIn(page: Page) {
  await page.goto(`${portalUrl}/sign-in`);
  // * Fetched from the Portal's own page, so the browser stores the cookie as it would after GitHub.
  const status = await page.evaluate(
    async ([url, githubId]) => {
      const response = await fetch(url!, {
        method: 'POST',
        credentials: 'include',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ githubId }),
      });
      return response.status;
    },
    [`${apiUrl}/api/auth/test/sign-in`, ownerGithubId]
  );
  expect(status).toBe(200);
}

test('the Owner edits the Profile and sees the change on the site', async ({
  page,
  context,
}) => {
  const headline = `Engineer ${Date.now()}`;
  const site = await context.newPage();
  // * Visited first, so the old page is in the site's cache.
  await site.goto(siteUrl);
  await expect(site.getByText(headline)).toBeHidden();

  await signIn(page);
  await page.goto(portalUrl);
  await expect(page.getByRole('link', { name: 'View site' })).toHaveAttribute(
    'href',
    siteUrl
  );
  const name = page.getByLabel('Name', { exact: true });
  const stored = await name.inputValue();

  await name.fill('');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('Not saved. Check: Name.')).toBeVisible();
  await expect(name).toHaveAttribute('aria-invalid', 'true');

  await name.fill(stored);
  await page.getByLabel('Headline').fill(headline);
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('status')).toHaveText(
    'Saved. The public site is up to date.'
  );
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth
  );
  expect(overflow).toBeLessThanOrEqual(0);

  // * A further edit is unsaved, so the Portal must stop saying it saved.
  await page.getByLabel('Location').fill('Somewhere else');
  await expect(page.getByRole('status')).toBeEmpty();

  await site.reload();
  await expect(site.getByText(headline)).toBeVisible();
});

test('the site refuses to refresh without the secret', async ({ request }) => {
  const response = await request.post(`${siteUrl}/api/revalidate`, {
    headers: { authorization: 'Bearer wrong' },
    data: { tag: 'profile' },
  });

  expect(response.status()).toBe(401);
});
