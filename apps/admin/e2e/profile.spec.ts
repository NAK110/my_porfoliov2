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

  const profile = page.getByRole('region', { name: 'Profile' });
  await name.fill('');
  await profile.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('Not saved. Check: Name.')).toBeVisible();
  await expect(name).toHaveAttribute('aria-invalid', 'true');

  await name.fill(stored);
  await page.getByLabel('Headline').fill(headline);
  await profile.getByRole('button', { name: 'Save' }).click();
  // * The Profile form is last in its region, after the two uploads.
  const status = profile.getByRole('status').last();
  await expect(status).toHaveText('Saved. The public site is up to date.');
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth
  );
  expect(overflow).toBeLessThanOrEqual(0);

  // * A further edit is unsaved, so the Portal must stop saying it saved.
  await page.getByLabel('Location').fill('Somewhere else');
  await expect(status).toBeEmpty();

  await site.reload();
  await expect(site.getByText(headline)).toBeVisible();
});

test('the Owner replaces the résumé and the site serves it', async ({
  page,
  request,
}) => {
  const resume = Buffer.from(`%PDF-1.7\n% ${Date.now()}\n%%EOF\n`);
  await signIn(page);
  await page.goto(portalUrl);
  const profile = page.getByRole('region', { name: 'Profile' });

  await page.getByLabel('Résumé').setInputFiles({
    name: 'cv.pdf',
    mimeType: 'application/pdf',
    buffer: resume,
  });
  await expect(profile.getByText('Saved.')).toBeVisible();

  const served = await request.get(`${siteUrl}/resume.pdf`);
  expect(served.headers()['content-type']).toBe('application/pdf');
  expect(await served.body()).toEqual(resume);
});

test('the Owner manages a contact link', async ({ page, context }) => {
  const label = `Blog ${Date.now()}`;
  const site = await context.newPage();
  await signIn(page);
  await page.goto(portalUrl);
  const links = page.getByRole('region', { name: 'Contact links' });
  const added = links.getByRole('listitem', { name: label });
  const form = links.locator('form').last();

  await form.getByLabel('Label').fill(label);
  await form.getByLabel('Address').fill('https://blog.example.com');
  await form.getByRole('button', { name: 'Add link' }).click();
  await expect(added).toBeVisible();
  await expect(form.getByLabel('Label')).toHaveValue('');
  // * Typing after an add must not reset the form.
  await form.getByLabel('Label').pressSequentially('Next');
  await expect(form.getByLabel('Label')).toHaveValue('Next');

  await links.getByRole('button', { name: `Move ${label} up` }).click();
  await expect(links.getByRole('listitem').nth(2)).toHaveAccessibleName(label);
  await site.goto(siteUrl);
  await expect(site.getByRole('link', { name: label })).toBeVisible();

  const hidden = added.getByRole('checkbox', { name: 'Hidden from visitors' });
  await hidden.click();
  await added.getByRole('button', { name: 'Save' }).click();
  await expect(added.getByRole('status')).toHaveText(
    'Saved. The public site is up to date.'
  );
  await site.reload();
  await expect(site.getByRole('link', { name: label })).toBeHidden();

  // * Cancelling keeps the link.
  const question = page.getByRole('alertdialog');
  await links.getByRole('button', { name: `Delete ${label}` }).click();
  await question.getByRole('button', { name: 'Cancel' }).click();
  await expect(question).toBeHidden();
  await expect(added).toBeVisible();
  await links.getByRole('button', { name: `Delete ${label}` }).click();
  await question.getByRole('button', { name: 'Delete' }).click();
  await expect(added).toBeHidden();
  await site.reload();
  await expect(site.getByRole('link', { name: label })).toBeHidden();
});

test('the site refuses to refresh without the secret', async ({ request }) => {
  const response = await request.post(`${siteUrl}/api/revalidate`, {
    headers: { authorization: 'Bearer wrong' },
    data: { tag: 'profile' },
  });

  expect(response.status()).toBe(401);
});
