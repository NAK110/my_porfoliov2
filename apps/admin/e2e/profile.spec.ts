import { readFile } from 'node:fs/promises';
import { expect, test, type Locator, type Page } from '@playwright/test';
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

async function expectNoOverflow(page: Page) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth
  );
  expect(overflow).toBeLessThanOrEqual(0);
}

const saved = 'Saved. The public site is up to date.';

// * The names of a table's rows, in order.
const rows = (scope: Locator) => scope.locator('tbody > tr');

// * Waits for each announcement before the next key.
async function moveUp(page: Page, scope: Locator, name: string) {
  await scope.getByRole('button', { name: `Reorder ${name}` }).focus();
  await page.keyboard.press('Space');
  const place = page.getByText(new RegExp(`^${name} is at position`));
  await expect(place).toBeAttached();
  const from = Number((await place.textContent())!.match(/position (\d+)/)![1]);
  // ! The sensor ignores keys for a moment after the announcement, so the arrow is pressed again.
  await expect(async () => {
    if (!(await place.textContent())!.includes(`position ${from - 1} of`)) {
      await page.keyboard.press('ArrowUp');
    }
    await expect(place).toContainText(`position ${from - 1} of`, {
      timeout: 500,
    });
  }).toPass();
  await page.keyboard.press('Space');
  await expect(page.getByText(`${name} dropped at position`)).toBeAttached();
}

async function confirmDelete(page: Page, row: Locator, name: string) {
  await row.getByRole('button', { name: `Delete ${name}` }).click();
  await page
    .getByRole('alertdialog')
    .getByRole('button', { name: 'Delete' })
    .click();
  await expect(row).toBeHidden();
}

// * The sidebar is a drawer on a phone, so it is opened before a page is chosen.
async function choose(page: Page, name: string) {
  await page.getByRole('button', { name: 'Toggle Sidebar' }).click();
  await page.getByRole('dialog').getByRole('link', { name }).click();
  await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();
}

const pages = [
  ['Profile', '/profile'],
  ['Contact links', '/contact-links'],
  ['Sections', '/sections'],
  ['Roles', '/roles'],
  ['Personal projects', '/personal-projects'],
  ['Technologies', '/technologies'],
  ['Skill groups', '/skill-groups'],
  ['Education', '/education'],
  ['Achievements', '/achievements'],
] as const;

test('every page in the sidebar has its own address', async ({ page }) => {
  await signIn(page);
  await page.goto(portalUrl);
  await expect(page).toHaveURL(`${portalUrl}/profile`);

  for (const [name, path] of pages) {
    await choose(page, name);
    await expect(page).toHaveURL(`${portalUrl}${path}`);
    await page.reload();
    await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();
    await expectNoOverflow(page);
  }
});

test('the Portal is dark until the Owner chooses light', async ({ page }) => {
  await signIn(page);
  await page.goto(portalUrl);
  const html = page.locator('html');
  await expect(html).toHaveClass(/\bdark\b/);

  await page.getByRole('button', { name: 'Toggle theme' }).click();
  await expect(html).toHaveClass(/\blight\b/);
  await page.reload();
  await expect(html).toHaveClass(/\blight\b/);
});

test('signing out leads to a sign-in page with only GitHub', async ({
  page,
}) => {
  await signIn(page);
  await page.goto(portalUrl);
  await page.getByRole('button', { name: 'Account menu' }).click();
  await page.getByRole('menuitem', { name: 'Sign out' }).click();

  await expect(page).toHaveURL(`${portalUrl}/sign-in`);
  await expect(page.getByText('Kosal Vathanak')).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Sign in with GitHub' })
  ).toBeVisible();
  await expect(page.getByRole('button')).toHaveCount(1);
  await expect(page.getByRole('textbox')).toHaveCount(0);
  await expectNoOverflow(page);

  await page.goto(`${portalUrl}/sign-in?error=account_not_allowed`);
  await expect(
    page.getByText('That GitHub account is not allowed.')
  ).toBeVisible();
});

test('an ended session sends the Owner to sign in', async ({
  page,
  context,
}) => {
  await signIn(page);
  await page.goto(portalUrl);
  await expect(page.getByLabel('Headline')).toBeVisible();

  await context.clearCookies();
  // * A page whose content has not been fetched yet.
  await choose(page, 'Achievements').catch(() => {});
  await expect(page).toHaveURL(`${portalUrl}/sign-in`);
});

const discardQuestion = (page: Page) =>
  page.getByRole('alertdialog', { name: 'Discard your unsaved changes?' });

test('leaving a changed form asks first', async ({ page }) => {
  await signIn(page);
  await page.goto(`${portalUrl}/roles`);
  await page.getByRole('link', { name: 'Edit Delightech' }).click();
  const rolePage = /\/roles\/\d+$/;
  await expect(page).toHaveURL(rolePage);
  const title = page.getByLabel('Title');
  const stored = await title.inputValue();
  const question = discardQuestion(page);
  const keepEditing = async () => {
    await question.getByRole('button', { name: 'Keep editing' }).click();
    await expect(question).toBeHidden();
    await expect(page).toHaveURL(rolePage);
    await expect(title).toHaveValue('Half typed');
  };
  // * Whether closing or reloading the tab would be questioned.
  const guarded = () =>
    page.evaluate(
      () =>
        !window.dispatchEvent(new Event('beforeunload', { cancelable: true }))
    );

  await title.fill('Half typed');
  expect(await guarded()).toBe(true);
  await page.getByRole('link', { name: 'Add Company work' }).click();
  await keepEditing();
  await page.getByRole('link', { name: 'Roles', exact: true }).click();
  await keepEditing();
  await page.getByRole('button', { name: 'Toggle Sidebar' }).click();
  await page.getByRole('dialog').getByRole('link', { name: 'Profile' }).click();
  await keepEditing();
  await page.evaluate(() => history.back());
  await keepEditing();
  await page.getByRole('button', { name: 'Account menu' }).click();
  await page.getByRole('menuitem', { name: 'Sign out' }).click();
  await keepEditing();

  // * Typed back to what is stored, so there is nothing to lose.
  await title.fill(stored);
  expect(await guarded()).toBe(false);
  await choose(page, 'Profile');
  await expect(question).toBeHidden();

  // * Discarding goes where the Owner was heading, by a link and by Back.
  await page.getByLabel('Headline').fill('Half typed');
  await page.evaluate(() => history.back());
  await question.getByRole('button', { name: 'Discard' }).click();
  await expect(page).toHaveURL(rolePage);
  await title.fill('Half typed');
  await page.getByRole('link', { name: 'Roles', exact: true }).click();
  await question.getByRole('button', { name: 'Discard' }).click();
  await expect(page).toHaveURL(`${portalUrl}/roles`);
});

test('a saved form lets the Owner leave without asking', async ({ page }) => {
  await signIn(page);
  await page.goto(`${portalUrl}/profile`);
  const location = page.getByLabel('Location');
  const stored = await location.inputValue();
  // * Stored trimmed, which the form then shows.
  await location.fill(`${stored}  `);
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText(saved)).toBeVisible();
  await choose(page, 'Education');
  await expect(discardQuestion(page)).toBeHidden();
});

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
  const profile = page.getByRole('region', { name: 'Profile' });
  const name = profile.getByLabel('Name', { exact: true });
  const stored = await name.inputValue();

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
  const manifest = await page.request.get(`${siteUrl}/manifest.webmanifest`);
  expect(await manifest.json()).toMatchObject({ name: stored });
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
  await page.goto(`${portalUrl}/contact-links`);
  const links = page.getByRole('region', { name: 'Contact links' });
  const dialog = page.getByRole('dialog');
  const added = links.getByRole('row', { name: label });

  await links.getByRole('button', { name: 'Add link' }).click();
  await dialog.getByLabel('Label').fill(label);
  await dialog.getByRole('button', { name: 'Add', exact: true }).click();
  await expect(dialog.getByText('Not saved. Check: Address.')).toBeVisible();
  await dialog.getByLabel('Address').fill('https://github.com/example');
  // * Held back, to try closing the dialog while it saves.
  const api = `${apiUrl}/owner/contact-links`;
  const held = Promise.withResolvers<void>();
  await page.route(api, async route => {
    if (route.request().method() === 'POST') await held.promise;
    await route.continue();
  });
  await dialog.getByRole('button', { name: 'Add', exact: true }).click();
  await expect(dialog.getByRole('button', { name: 'Saving…' })).toBeVisible();
  await page.keyboard.press('Escape');
  // * Long enough for a dialog that was closing to be gone.
  await page.waitForTimeout(500);
  await expect(dialog).toBeVisible();
  held.resolve();
  await expect(dialog).toBeHidden();
  await expect(added).toBeVisible();
  await expect(page.getByText(saved)).toBeVisible();

  await moveUp(page, links, label);
  await expect(rows(links).nth(2)).toHaveAccessibleName(label);
  await expect(page.getByText(saved)).toHaveCount(1);
  await site.goto(siteUrl);
  const published = site.getByRole('link', { name: label });
  await expect(published).toBeVisible();
  // * The logo follows the address, whatever the label says.
  await expect(published.locator('svg.fill-current')).toBeVisible();
  await page.reload();
  await expect(rows(links).nth(2)).toHaveAccessibleName(label);

  await links.getByRole('button', { name: `Edit ${label}` }).click();
  await dialog.getByRole('checkbox', { name: 'Hidden from visitors' }).click();
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(dialog).toBeHidden();
  await expect(added.getByText('Hidden', { exact: true })).toBeVisible();
  await site.reload();
  await expect(site.getByRole('link', { name: label })).toBeHidden();
  await expectNoOverflow(page);

  // * Cancelling keeps the link.
  const question = page.getByRole('alertdialog');
  await links.getByRole('button', { name: `Delete ${label}` }).click();
  await question.getByRole('button', { name: 'Cancel' }).click();
  await expect(question).toBeHidden();
  await expect(added).toBeVisible();
  await confirmDelete(page, added, label);
  await site.reload();
  await expect(site.getByRole('link', { name: label })).toBeHidden();
});

test('a row is dragged by its handle with a finger', async ({ page }) => {
  await signIn(page);
  await page.goto(`${portalUrl}/sections`);
  const sections = page.getByRole('region', { name: 'Sections' });
  const items = sections.getByRole('listitem');
  await expect(items.nth(3)).toHaveAccessibleName('Skills');
  const from = (await sections
    .getByRole('button', { name: 'Reorder Skills' })
    .boundingBox())!;
  const onto = (await items.nth(2).boundingBox())!;

  const touch = await page.context().newCDPSession(page);
  const at = (type: string, y?: number) =>
    touch.send('Input.dispatchTouchEvent', {
      type: type as 'touchStart',
      touchPoints: y === undefined ? [] : [{ x: from.x + from.width / 2, y }],
    });
  const startY = from.y + from.height / 2;
  const endY = onto.y + onto.height / 2;
  await at('touchStart', startY);
  for (let step = 1; step <= 10; step++) {
    await at('touchMove', startY + ((endY - startY) * step) / 10);
  }
  await at('touchEnd');
  await expect(items.nth(2)).toHaveAccessibleName('Skills');
  await expect(sections.getByRole('status').last()).toHaveText(saved);

  // * The other tests expect the Sections as they started.
  await moveUp(page, sections, 'Personal projects');
  await expect(items.nth(2)).toHaveAccessibleName('Personal projects');
  await expect(sections.getByRole('status').last()).toHaveText(saved);
});

test('the Owner adds a technology and puts it in a skill group', async ({
  page,
  context,
}) => {
  const stamp = Date.now();
  const name = `Svelte ${stamp}`;
  const groupName = `Extras ${stamp}`;
  const site = await context.newPage();
  await signIn(page);
  await page.goto(`${portalUrl}/technologies`);
  const technologies = page.getByRole('region', { name: 'Technologies' });
  const groups = page.getByRole('region', { name: 'Skill groups' });

  const dialog = page.getByRole('dialog');
  const added = technologies.getByRole('row', { name });

  // * A name that an icon carries picks that icon without being asked.
  await technologies.getByRole('button', { name: 'Add technology' }).click();
  await dialog.getByLabel('Name').fill('svelte');
  await expect(
    dialog.getByRole('button', { name: 'Svelte', exact: true })
  ).toHaveAttribute('aria-pressed', 'true');

  await dialog.getByLabel('Name').fill(name);
  await dialog.getByLabel('Icon', { exact: true }).fill('svelte');
  await dialog.getByRole('button', { name: 'Svelte', exact: true }).click();
  await dialog.getByRole('button', { name: 'Add', exact: true }).click();
  await expect(dialog).toBeHidden();
  await expect(added).toBeVisible();

  await choose(page, 'Skill groups');
  await groups.getByRole('button', { name: 'Add skill group' }).click();
  await dialog.getByLabel('Group name').fill(groupName);
  for (const technology of ['BullMQ', name]) {
    await dialog.getByRole('combobox', { name: 'Add a technology' }).click();
    await page.getByRole('option', { name: technology }).click();
  }
  const handle = dialog.getByRole('button', { name: `Reorder ${name}` });
  await handle.focus();
  await page.keyboard.press('Space');
  await expect(handle).toHaveAttribute('aria-pressed', 'true');
  await expect(async () => {
    if ((await handle.getAttribute('aria-pressed')) === 'true') {
      await page.keyboard.press('Escape');
    }
    await expect(handle).not.toHaveAttribute('aria-pressed', 'true', {
      timeout: 500,
    });
  }).toPass();
  await expect(dialog.getByLabel('Group name')).toHaveValue(groupName);
  await moveUp(page, dialog, name);
  await expect(dialog.getByRole('listitem').first()).toHaveAccessibleName(name);
  await dialog.getByRole('button', { name: 'Add', exact: true }).click();
  await expect(dialog).toBeHidden();
  const group = groups.getByRole('row', { name: groupName });
  await expect(group).toContainText(`${name}, BullMQ`);

  await site.goto(siteUrl);
  const skills = site.locator('#skills');
  await expect(skills.getByText(groupName)).toBeVisible();
  // * The strip repeats its row, so the loop has no seam.
  await expect(site.locator('.marquee').getByText(name)).toHaveCount(2);

  await choose(page, 'Technologies');
  await expect(
    added.getByRole('button', { name: `Delete ${name}` })
  ).toBeDisabled();
  await added.getByRole('button', { name: `Edit ${name}` }).click();
  await expect(dialog.getByText(`In ${groupName}.`)).toBeVisible();
  await expectNoOverflow(page);
  await dialog.getByRole('button', { name: 'Close' }).click();

  await choose(page, 'Skill groups');
  await confirmDelete(page, group, groupName);
  await choose(page, 'Technologies');
  await confirmDelete(page, added, name);
  await site.reload();
  await expect(skills.getByText(groupName)).toBeHidden();
});

async function pickMonth(
  page: Page,
  trigger: Locator,
  month: string,
  year: string
) {
  await trigger.click();
  const calendar = page.locator('[data-slot="calendar"]');
  await calendar.getByRole('combobox', { name: /year/i }).selectOption(year);
  await calendar
    .getByRole('combobox', { name: /month/i })
    .selectOption({ label: month });
  await calendar.getByRole('button', { name: / 15th, / }).click();
  await expect(calendar).toBeHidden();
  await expect(trigger).toContainText(`${month} ${year}`);
}

test('the Owner manages Roles', async ({ page, context }) => {
  const stamp = Date.now();
  const organisation = `Engines ${stamp}`;
  const title = `Architect ${stamp}`;
  const site = await context.newPage();
  await signIn(page);
  await page.goto(`${portalUrl}/roles`);
  const roles = page.getByRole('region', { name: 'Roles' });
  await roles.getByRole('link', { name: 'Add Role' }).click();
  await expect(page).toHaveURL(`${portalUrl}/roles/new`);

  await page.getByLabel('Organisation').fill(organisation);
  await page.getByLabel('Title').fill('Engineer');
  await pickMonth(
    page,
    page.getByRole('button', { name: /^Start month/ }),
    'Mar',
    '2024'
  );
  await pickMonth(
    page,
    page.getByRole('button', { name: /^End month/ }),
    'May',
    '2025'
  );
  await page.getByRole('button', { name: 'Clear End month' }).click();
  await page.getByRole('button', { name: 'Add Role' }).click();

  // * The new Role has its own address, where its logo is added.
  await expect(page).toHaveURL(/\/roles\/\d+$/);
  await expect(page.getByText(saved)).toBeVisible();
  await page.reload();
  await expect(page.getByLabel('Organisation')).toHaveValue(organisation);
  await page.getByLabel('Logo').setInputFiles({
    name: 'logo.png',
    mimeType: 'image/png',
    buffer: Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
      'base64'
    ),
  });
  await expect(page.getByRole('img', { name: 'Current logo' })).toBeVisible();

  await site.goto(siteUrl);
  const others = site.locator('#roles');
  await expect(others.getByText(organisation)).toBeVisible();
  await expect(others.getByText('Mar 2024 to present')).toBeVisible();
  // * The employer keeps its own block, and is not listed again.
  const employer = site.locator('#delightech');
  await expect(employer.getByText('Technical leadership')).toBeVisible();
  await expect(others.getByText('Delightech')).toBeHidden();

  // * The structured data follows the first Role that has not ended.
  await choose(page, 'Roles');
  await roles.getByRole('link', { name: 'Edit Delightech' }).click();
  await page.getByLabel('Title').fill(title);
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText(saved)).toBeVisible();
  await site.reload();
  await expect(
    employer.getByText(`${title}, Sep 2025 to present`)
  ).toBeVisible();
  const person = await site
    .locator('script[type="application/ld+json"]')
    .textContent();
  expect(JSON.parse(person!)).toMatchObject({
    jobTitle: title,
    worksFor: { name: 'Delightech' },
  });
  await expectNoOverflow(page);

  await choose(page, 'Roles');
  await expectNoOverflow(page);
  await confirmDelete(
    page,
    roles.getByRole('row', { name: organisation }),
    organisation
  );
  await site.reload();
  await expect(others.getByText(organisation)).toBeHidden();
});

test('the Owner manages a Personal project', async ({ page, context }) => {
  const name = `Compiler ${Date.now()}`;
  const site = await context.newPage();
  await signIn(page);
  await page.goto(`${portalUrl}/personal-projects`);
  const projects = page.getByRole('region', { name: 'Personal projects' });
  await projects.getByRole('link', { name: 'Add project' }).click();
  await expect(page).toHaveURL(`${portalUrl}/personal-projects/new`);

  await page.getByLabel('Name').fill(name);
  await page.getByLabel('Summary').fill('Compiles things.');
  for (const [index, label] of ['Live', 'Code'].entries()) {
    await page.getByRole('button', { name: 'Add link' }).click();
    const link = page.getByRole('listitem', { name: `Link ${index + 1}` });
    await link.getByLabel('Label').fill(label);
    await link.getByLabel('Address').fill('https://compiler.example.com');
  }
  await moveUp(page, page.locator('form'), 'link 2');
  // * The focus goes with the row that was moved.
  await expect(
    page.getByRole('button', { name: 'Reorder link 1' })
  ).toBeFocused();
  await page.getByRole('button', { name: 'Add project' }).click();
  await expect(page).toHaveURL(/\/personal-projects\/\d+$/);
  await expect(page.getByText(saved)).toBeVisible();

  await site.goto(siteUrl);
  const section = site.locator('#projects');
  await expect(section.getByText(name)).toBeVisible();
  await expect(
    section.getByRole('link', { name: new RegExp(`^${name}: `) })
  ).toHaveText(['Code', 'Live']);

  await choose(page, 'Personal projects');
  const added = projects.getByRole('row', { name });
  await moveUp(page, projects, name);
  await expect(rows(projects).nth(4)).toHaveAccessibleName(name);

  await projects.getByRole('link', { name: `Edit ${name}` }).click();
  await page.getByRole('button', { name: 'Remove link 1' }).click();
  await page.getByRole('checkbox', { name: 'Hidden from visitors' }).click();
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText(saved)).toBeVisible();
  await site.reload();
  await expect(section.getByText(name)).toBeHidden();
  await expectNoOverflow(page);

  await choose(page, 'Personal projects');
  await expect(added.getByText('Hidden', { exact: true })).toBeVisible();
  await expectNoOverflow(page);
  await confirmDelete(page, added, name);
});

test('a slow add neither repeats nor pulls the Owner back', async ({
  page,
}) => {
  const name = `Slow ${Date.now()}`;
  await signIn(page);
  await page.goto(`${portalUrl}/personal-projects/new`);
  const held = Promise.withResolvers<void>();
  await page.route(`${apiUrl}/owner/personal-projects`, async route => {
    if (route.request().method() === 'POST') await held.promise;
    await route.continue();
  });
  await page.getByLabel('Name').fill(name);
  await page.getByLabel('Summary').fill('Takes its time.');
  await page.getByRole('button', { name: 'Add project' }).click();
  // * Still unsaved until the API answers, so leaving is questioned.
  await page.getByRole('button', { name: 'Toggle Sidebar' }).click();
  await page
    .getByRole('dialog')
    .getByRole('link', { name: 'Education' })
    .click();
  await discardQuestion(page).getByRole('button', { name: 'Discard' }).click();
  await expect(
    page.getByRole('heading', { level: 1, name: 'Education' })
  ).toBeVisible();
  const answered = page.waitForResponse(
    response => response.request().method() === 'POST'
  );
  held.resolve();
  await answered;
  // * Long enough for a page change that should not happen.
  await page.waitForTimeout(1000);
  await expect(page).toHaveURL(`${portalUrl}/education`);

  await choose(page, 'Personal projects');
  const projects = page.getByRole('region', { name: 'Personal projects' });
  const added = projects.getByRole('row', { name });
  await confirmDelete(page, added, name);
});

test('the Owner manages Education and Achievements', async ({
  page,
  context,
}) => {
  const stamp = Date.now();
  const degree = `Degree ${stamp}`;
  const prize = `Prize ${stamp}`;
  const site = await context.newPage();
  await signIn(page);
  await page.goto(`${portalUrl}/education`);
  const dialog = page.getByRole('dialog').filter({ hasText: 'Title' });
  const calendar = page.locator('[data-slot="calendar"]');

  const education = page.getByRole('region', { name: 'Education' });
  await education.getByRole('button', { name: 'Add Education' }).click();
  await dialog.getByLabel('Title').fill(degree);
  await dialog.getByLabel('Institution').fill('Night School');
  // * A year without a month, taken from the year on display.
  await dialog.getByRole('button', { name: /^Start/ }).click();
  await calendar.getByRole('combobox', { name: /year/i }).selectOption('2019');
  await page.getByRole('button', { name: 'Use 2019 without a month' }).click();
  await expect(calendar).toBeHidden();
  await pickMonth(
    page,
    dialog.getByRole('button', { name: /^End/ }),
    'May',
    '2021'
  );
  await dialog.getByRole('button', { name: 'Add', exact: true }).click();
  const addedDegree = education.getByRole('row', { name: degree });
  await expect(addedDegree).toBeVisible();
  await expectNoOverflow(page);

  await choose(page, 'Achievements');
  const achievements = page.getByRole('region', { name: 'Achievements' });
  await achievements.getByRole('button', { name: 'Add Achievement' }).click();
  await dialog.getByLabel('Title').fill(prize);
  await dialog.getByLabel('Organisation').fill('Royal Society');
  await pickMonth(
    page,
    dialog.getByRole('button', { name: /^Date/ }),
    'Jun',
    '2023'
  );
  await dialog.getByRole('button', { name: 'Add', exact: true }).click();
  const addedPrize = achievements.getByRole('row', { name: prize });
  await expect(addedPrize).toBeVisible();

  await site.goto(siteUrl);
  await expect(site.locator('#education').getByText(degree)).toBeVisible();
  await expect(
    site.locator('#education').getByText('2019 to May 2021')
  ).toBeVisible();
  await expect(site.locator('#achievements').getByText(prize)).toBeVisible();
  await expect(
    site.locator('#achievements').getByText('Jun 2023')
  ).toBeVisible();
  await expectNoOverflow(page);

  await confirmDelete(page, addedPrize, prize);
  await choose(page, 'Education');
  await confirmDelete(page, addedDegree, degree);
  await site.reload();
  await expect(site.getByText(degree)).toBeHidden();
  await expect(site.getByText(prize)).toBeHidden();
});

test('the site refuses to refresh without the secret', async ({ request }) => {
  const response = await request.post(`${siteUrl}/api/revalidate`, {
    headers: { authorization: 'Bearer wrong' },
    data: { tag: 'profile' },
  });

  expect(response.status()).toBe(401);
});

test('the Owner manages Company work', async ({ page, context }) => {
  const name = `Loom ${Date.now()}`;
  const site = await context.newPage();
  await site.goto(siteUrl);
  const employer = site.locator('#delightech');
  await expect(employer.getByText('Loan origination system')).toBeVisible();

  await signIn(page);
  await page.goto(`${portalUrl}/roles`);
  await page.getByRole('link', { name: 'Edit Delightech' }).click();
  await expect(page).toHaveURL(/\/roles\/\d+$/);
  const rolePage = page.url();
  const section = page.getByRole('region', { name: 'Company work' });

  await section.getByRole('link', { name: 'Add Company work' }).click();
  await expect(page).toHaveURL(`${rolePage}/company-work/new`);
  await expect(page.getByText('Everything here is public.')).toBeVisible();
  await page.getByLabel('Name', { exact: true }).fill(name);
  await page.getByLabel('Summary').fill('Weaves patterns.');
  await page.getByRole('button', { name: 'Add point' }).click();
  await page.getByLabel('Label', { exact: true }).fill('Cards');
  await page.getByLabel('Text', { exact: true }).fill('Reads punched cards.');
  await page.getByRole('combobox', { name: 'Add a technology' }).click();
  await page.getByRole('option', { name: 'BullMQ' }).click();
  await page.getByRole('button', { name: 'Add Company work' }).click();

  await expect(page).toHaveURL(/\/company-work\/\d+$/);
  await expect(page.getByText(saved)).toBeVisible();
  await page.reload();
  await expect(page.getByLabel('Name', { exact: true })).toHaveValue(name);
  await expectNoOverflow(page);

  await page.goto(rolePage);
  const added = section.getByRole('row', { name });
  await moveUp(page, section, name);
  await expect(rows(section).nth(3)).toHaveAccessibleName(name);
  await expect(section.getByText(saved)).toBeVisible();
  await site.reload();
  await expect(employer.getByText('Reads punched cards.')).toBeVisible();
  await expect(employer.getByRole('heading', { level: 3 }).nth(3)).toHaveText(
    name
  );
  await expectNoOverflow(page);

  await confirmDelete(page, added, name);
  await site.reload();
  await expect(employer.getByText(name)).toBeHidden();
});

test('the Owner reorders and hides Sections', async ({
  page,
  context,
  request,
}) => {
  const site = await context.newPage();
  await signIn(page);
  await page.goto(`${portalUrl}/sections`);
  const sections = page.getByRole('region', { name: 'Sections' });
  const skills = sections.getByRole('listitem', { name: 'Skills' });
  const headings = site.getByRole('heading', { level: 2 });

  await site.goto(siteUrl);
  await expect(headings).toHaveText([
    'Delightech',
    'Other roles',
    'Personal projects',
    'Skills',
    'Education',
    'Achievements',
  ]);

  await moveUp(page, sections, 'Skills');
  await expect(sections.getByRole('listitem').nth(2)).toHaveAccessibleName(
    'Skills'
  );
  await expect(sections.getByRole('status').last()).toHaveText(saved);
  await site.reload();
  await expect(headings).toHaveText([
    'Delightech',
    'Other roles',
    'Skills',
    'Personal projects',
    'Education',
    'Achievements',
  ]);
  // * The shared anchors lead to the same Sections wherever they are.
  for (const [anchor, heading] of [
    ['delightech', 'Delightech'],
    ['roles', 'Other roles'],
    ['projects', 'Personal projects'],
    ['skills', 'Skills'],
    ['education', 'Education'],
    ['achievements', 'Achievements'],
  ]) {
    await expect(
      site.locator(`#${anchor}`).getByRole('heading', { level: 2 })
    ).toHaveText(heading!);
  }
  await site.goto(`${siteUrl}/achievements`);
  await expect(site).toHaveURL(`${siteUrl}/#achievements`);

  const hidden = skills.getByRole('checkbox', { name: 'Hidden from visitors' });
  await hidden.click();
  await expect(hidden).toBeChecked();
  await expect(skills.getByRole('status')).toHaveText(saved);
  await site.reload();
  await expect(site.locator('#skills')).toHaveCount(0);
  await expect(site.locator('.marquee')).toBeVisible();
  expect(await (await request.get(`${apiUrl}/skills`)).json()).toEqual([]);
  await expectNoOverflow(page);

  // * The other tests expect the Sections as they started.
  await hidden.click();
  await expect(hidden).not.toBeChecked();
  await moveUp(page, sections, 'Personal projects');
  await expect(sections.getByRole('listitem').nth(2)).toHaveAccessibleName(
    'Personal projects'
  );
  await expect(sections.getByRole('status').last()).toHaveText(saved);
  await site.reload();
  await expect(headings).toHaveText([
    'Delightech',
    'Other roles',
    'Personal projects',
    'Skills',
    'Education',
    'Achievements',
  ]);
});

test('the Owner downloads all content as one file', async ({ page }) => {
  await signIn(page);
  await page.goto(portalUrl);

  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Account menu' }).click();
  await page.getByRole('menuitem', { name: 'Download all content' }).click();
  const file = await download;

  expect(file.suggestedFilename()).toBe('portfolio-content.json');
  const content = JSON.parse(await readFile(await file.path(), 'utf8'));
  expect(content.profile.name).toBe('Kosal Vathanak');
});
