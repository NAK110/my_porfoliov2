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
  await page.goto(portalUrl);
  const links = page.getByRole('region', { name: 'Contact links' });
  const added = links.getByRole('listitem', { name: label });
  const form = links.locator('form').last();

  await form.getByLabel('Label').fill(label);
  await form.getByLabel('Address').fill('https://github.com/example');
  await form.getByRole('button', { name: 'Add link' }).click();
  await expect(added).toBeVisible();
  await expect(form.getByLabel('Label')).toHaveValue('');
  // * Typing after an add must not reset the form.
  await form.getByLabel('Label').pressSequentially('Next');
  await expect(form.getByLabel('Label')).toHaveValue('Next');

  await links.getByRole('button', { name: `Move ${label} up` }).click();
  await expect(links.getByRole('listitem').nth(2)).toHaveAccessibleName(label);
  await site.goto(siteUrl);
  const published = site.getByRole('link', { name: label });
  await expect(published).toBeVisible();
  // * The logo follows the address, whatever the label says.
  await expect(published.locator('svg.fill-current')).toBeVisible();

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

test('the Owner adds a technology and puts it in a skill group', async ({
  page,
  context,
}) => {
  const stamp = Date.now();
  const name = `Svelte ${stamp}`;
  const groupName = `Extras ${stamp}`;
  const site = await context.newPage();
  await signIn(page);
  await page.goto(portalUrl);
  const technologies = page.getByRole('region', { name: 'Technologies' });
  const groups = page.getByRole('region', { name: 'Skill groups' });

  const dialog = page.getByRole('dialog');
  const added = technologies.getByRole('listitem', { name });
  const add = technologies.getByRole('button', { name: 'Add technology' });

  // * A name that an icon carries picks that icon without being asked.
  await add.click();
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

  const newGroup = groups.locator('form').last();
  await newGroup.getByLabel('Group name').fill(groupName);
  await newGroup.getByRole('combobox', { name: 'Add a technology' }).click();
  await page.getByRole('option', { name }).click();
  await newGroup.getByRole('button', { name: 'Add group' }).click();
  const group = groups.getByRole('listitem', { name: groupName, exact: true });
  await expect(group).toBeVisible();

  await site.goto(siteUrl);
  const skills = site.locator('#skills');
  await expect(skills.getByText(groupName)).toBeVisible();
  // * The strip repeats its row, so the loop has no seam.
  await expect(site.locator('.marquee').getByText(name)).toHaveCount(2);

  await added.getByRole('button').click();
  await expect(
    dialog.getByRole('button', { name: `Delete ${name}` })
  ).toBeDisabled();
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth
  );
  expect(overflow).toBeLessThanOrEqual(0);
  await dialog.getByRole('button', { name: 'Close' }).click();

  await group.locator('summary').click();
  await group.getByRole('button', { name: `Delete ${groupName}` }).click();
  const question = page.getByRole('alertdialog');
  await question.getByRole('button', { name: 'Delete' }).click();
  await expect(group).toBeHidden();

  await added.getByRole('button').click();
  await dialog.getByRole('button', { name: `Delete ${name}` }).click();
  await question.getByRole('button', { name: 'Delete' }).click();
  await expect(added).toBeHidden();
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
  await page.goto(portalUrl);
  const roles = page.getByRole('region', { name: 'Roles' });
  const form = roles.locator('form').last();

  await form.getByLabel('Organisation').fill(organisation);
  await form.getByLabel('Title').fill('Engineer');
  await pickMonth(
    page,
    form.getByRole('button', { name: /^Start month/ }),
    'Mar',
    '2024'
  );
  await pickMonth(
    page,
    form.getByRole('button', { name: /^End month/ }),
    'May',
    '2025'
  );
  await form.getByRole('button', { name: 'Clear End month' }).click();
  await form.getByRole('button', { name: 'Add Role' }).click();
  const added = roles.getByRole('listitem', { name: organisation });
  await expect(added).toBeVisible();

  await added.locator('summary').click();
  await added.getByLabel('Logo').setInputFiles({
    name: 'logo.png',
    mimeType: 'image/png',
    buffer: Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
      'base64'
    ),
  });
  await expect(added.getByRole('img', { name: 'Current logo' })).toBeVisible();

  await site.goto(siteUrl);
  const others = site.locator('#roles');
  await expect(others.getByText(organisation)).toBeVisible();
  await expect(others.getByText('Mar 2024 to present')).toBeVisible();
  // * The employer keeps its own block, and is not listed again.
  const employer = site.locator('#delightech');
  await expect(employer.getByText('Technical leadership')).toBeVisible();
  await expect(others.getByText('Delightech')).toBeHidden();

  // * The structured data follows the first Role that has not ended.
  const current = roles.getByRole('listitem', { name: 'Delightech' });
  await current.locator('summary').click();
  await current.getByLabel('Title').fill(title);
  await current.getByRole('button', { name: 'Save' }).click();
  await expect(current.getByRole('status').last()).toHaveText(
    'Saved. The public site is up to date.'
  );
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

  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth
  );
  expect(overflow).toBeLessThanOrEqual(0);

  await added.getByRole('button', { name: `Delete ${organisation}` }).click();
  await page
    .getByRole('alertdialog')
    .getByRole('button', { name: 'Delete' })
    .click();
  await expect(added).toBeHidden();
  await site.reload();
  await expect(others.getByText(organisation)).toBeHidden();
});

test('the Owner manages a Personal project', async ({ page, context }) => {
  const name = `Compiler ${Date.now()}`;
  const site = await context.newPage();
  await signIn(page);
  await page.goto(portalUrl);
  const projects = page.getByRole('region', { name: 'Personal projects' });
  const form = projects.locator('form').last();

  await form.getByLabel('Name').fill(name);
  await form.getByLabel('Summary').fill('Compiles things.');
  for (const [index, label] of ['Live', 'Code'].entries()) {
    await form.getByRole('button', { name: 'Add link' }).click();
    const link = form.getByRole('listitem', { name: `Link ${index + 1}` });
    await link.getByLabel('Label').fill(label);
    await link.getByLabel('Address').fill('https://compiler.example.com');
  }
  await form.getByRole('button', { name: 'Move link 2 up' }).click();
  await form.getByRole('button', { name: 'Add project' }).click();
  const added = projects.getByRole('listitem', { name, exact: true });
  await expect(added).toBeVisible();

  await site.goto(siteUrl);
  const section = site.locator('#projects');
  await expect(section.getByText(name)).toBeVisible();
  await expect(
    section.getByRole('link', { name: new RegExp(`^${name}: `) })
  ).toHaveText(['Code', 'Live']);

  await added.locator('summary').click();
  await added.getByRole('button', { name: `Move ${name} up` }).click();
  await expect(
    projects.locator(':scope > ul > li').nth(4)
  ).toHaveAccessibleName(name);

  await added.getByRole('button', { name: 'Remove link 1' }).click();
  await added.getByRole('checkbox', { name: 'Hidden from visitors' }).click();
  await added.getByRole('button', { name: 'Save' }).click();
  await expect(added.getByRole('status')).toHaveText(
    'Saved. The public site is up to date.'
  );
  await site.reload();
  await expect(section.getByText(name)).toBeHidden();
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth
  );
  expect(overflow).toBeLessThanOrEqual(0);

  await added.getByRole('button', { name: `Delete ${name}` }).click();
  await page
    .getByRole('alertdialog')
    .getByRole('button', { name: 'Delete' })
    .click();
  await expect(added).toBeHidden();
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
  await page.goto(portalUrl);

  const education = page.getByRole('region', { name: 'Education' });
  const newEducation = education.locator('form').last();
  await newEducation.getByLabel('Title').fill(degree);
  await newEducation.getByLabel('Institution').fill('Night School');
  // * A year without a month, taken from the year on display.
  await newEducation.getByRole('button', { name: /^Start/ }).click();
  const calendar = page.locator('[data-slot="calendar"]');
  await calendar.getByRole('combobox', { name: /year/i }).selectOption('2019');
  await page.getByRole('button', { name: 'Use 2019 without a month' }).click();
  await expect(calendar).toBeHidden();
  await pickMonth(
    page,
    newEducation.getByRole('button', { name: /^End/ }),
    'May',
    '2021'
  );
  await newEducation.getByRole('button', { name: 'Add Education' }).click();
  const addedDegree = education.getByRole('listitem', { name: degree });
  await expect(addedDegree).toBeVisible();

  const achievements = page.getByRole('region', { name: 'Achievements' });
  const newAchievement = achievements.locator('form').last();
  await newAchievement.getByLabel('Title').fill(prize);
  await newAchievement.getByLabel('Organisation').fill('Royal Society');
  await pickMonth(
    page,
    newAchievement.getByRole('button', { name: /^Date/ }),
    'Jun',
    '2023'
  );
  await newAchievement.getByRole('button', { name: 'Add Achievement' }).click();
  const addedPrize = achievements.getByRole('listitem', { name: prize });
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

  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth
  );
  expect(overflow).toBeLessThanOrEqual(0);

  const question = page.getByRole('alertdialog');
  for (const added of [addedDegree, addedPrize]) {
    await added.locator('summary').click();
    await added.getByRole('button', { name: /^Delete/ }).click();
    await question.getByRole('button', { name: 'Delete' }).click();
    await expect(added).toBeHidden();
  }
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
  await page.goto(portalUrl);
  const section = page.getByRole('region', { name: 'Company work' });
  const role = section.getByRole('group', { name: 'Delightech Company work' });

  await role.getByText('New Company work').click();
  const form = role.locator('form').last();
  await expect(form.getByText('Everything here is public.')).toBeVisible();
  await form.getByLabel('Name', { exact: true }).fill(name);
  await form.getByLabel('Summary').fill('Weaves patterns.');
  await form.getByRole('button', { name: 'Add point' }).click();
  await form.getByLabel('Label', { exact: true }).fill('Cards');
  await form.getByLabel('Text', { exact: true }).fill('Reads punched cards.');
  await form.getByRole('combobox', { name: 'Add a technology' }).click();
  await page.getByRole('option', { name: 'BullMQ' }).click();
  await form.getByRole('button', { name: 'Add Company work' }).click();
  const added = role.getByRole('listitem', { name, exact: true });
  await expect(added).toBeVisible();

  await added.locator('summary').click();
  await added.getByRole('button', { name: `Move ${name} up` }).click();
  await expect(role.locator('details > summary').nth(3)).toHaveText(name);
  await site.reload();
  await expect(employer.getByText('Reads punched cards.')).toBeVisible();
  await expect(employer.getByRole('heading', { level: 3 }).nth(3)).toHaveText(
    name
  );

  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth
  );
  expect(overflow).toBeLessThanOrEqual(0);

  await added.getByRole('button', { name: `Delete ${name}` }).click();
  await page
    .getByRole('alertdialog')
    .getByRole('button', { name: 'Delete' })
    .click();
  await expect(added).toBeHidden();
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
  await page.goto(portalUrl);
  const sections = page.getByRole('region', { name: 'Sections' });
  const skills = sections.getByRole('listitem', { name: 'Skills' });
  const headings = site.getByRole('heading', { level: 2 });
  const saved = 'Saved. The public site is up to date.';

  await site.goto(siteUrl);
  await expect(headings).toHaveText([
    'Delightech',
    'Other roles',
    'Personal projects',
    'Skills',
    'Education',
    'Achievements',
  ]);

  await sections.getByRole('button', { name: 'Move Skills up' }).click();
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
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth
  );
  expect(overflow).toBeLessThanOrEqual(0);

  // * The other tests expect the Sections as they started.
  await hidden.click();
  await expect(hidden).not.toBeChecked();
  await sections.getByRole('button', { name: 'Move Skills down' }).click();
  await expect(sections.getByRole('listitem').nth(3)).toHaveAccessibleName(
    'Skills'
  );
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
  await page.getByRole('link', { name: 'Download all content' }).click();
  const file = await download;

  expect(file.suggestedFilename()).toBe('portfolio-content.json');
  const content = JSON.parse(await readFile(await file.path(), 'utf8'));
  expect(content.profile.name).toBe('Kosal Vathanak');
});
