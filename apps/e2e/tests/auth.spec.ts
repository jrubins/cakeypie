import { randomUUID } from 'node:crypto';
import { DebateSchema } from '@app/shared';
import { anotherUser, expect, test, unique } from './fixtures.ts';

test.describe('signed out', () => {
  test.use({ signedIn: false });

  test('reads a debate, then signs in to vote and comes back to it', async ({
    page,
    api,
    capture,
  }) => {
    const debate = DebateSchema.parse(
      await (await api.post('/debates', { data: { sideA: unique('Cake'), sideB: 'Pie' } })).json(),
    );
    const name = unique('Trifle');
    await api.post(`/debates/${debate.slug}/things`, { data: { name, lean: 'definitely_a' } });

    // Signed out, the debate opens on its results (voting needs an account).
    await page.goto(`/d/${debate.slug}`);
    await expect(page).toHaveURL(new RegExp(`/d/${debate.slug}/results$`));
    await expect(
      page.getByRole('heading', { level: 1, name: `${debate.sideA} or Pie?` }),
    ).toBeVisible();
    const debateNav = page.getByRole('navigation', { name: 'Debate' });
    await expect(debateNav.getByRole('link', { name: 'Vote' })).toHaveCount(0);
    const row = page.getByRole('button', { name: new RegExp(`^${name}`) });
    await row.click();
    const card = page.getByRole('article', { name });
    await expect(card).toContainText(`1 vote: 100% lean ${debate.sideA}. Where do you stand?`);
    await expect(page.getByText('Sign in to vote and add things.')).toBeVisible();
    await capture('debate-signed-out');

    await card.getByRole('slider').click();
    await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible();
    await page.getByLabel('User ID').fill(`e2e-signin-${randomUUID()}`);
    await page.getByRole('button', { name: 'Sign in' }).click();

    // Back on the results, now with a Vote tab.
    await expect(page).toHaveURL(new RegExp(`/d/${debate.slug}/results$`));
    await expect(debateNav.getByRole('link', { name: 'Vote' })).toBeVisible();
    await row.click();
    // Tapping the waiting handle in the middle votes "Can't decide".
    await card.getByRole('slider').click();
    await expect(card).toContainText("You said Can't decide.");
    await expect(card.getByRole('slider')).toHaveAttribute('aria-valuetext', "Can't decide");

    // The session is an HttpOnly cookie on the web app's origin, so it survives a reload.
    const cookies = await page.context().cookies();
    expect(cookies.find((cookie) => cookie.name === 'app_dev_session')?.httpOnly).toBe(true);
    await page.reload();
    await expect(page.getByRole('button', { name: 'Sign out' })).toBeVisible();
  });

  test('reads the home page and stats', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1, name: 'Settle it.' })).toBeVisible();
    await expect(page.getByText('Sign in to start a debate.')).toBeVisible();

    await page.getByRole('link', { name: /The original/ }).click();
    await page
      .getByRole('navigation', { name: 'Debate' })
      .getByRole('link', { name: 'Stats' })
      .click();
    await expect(page.getByRole('heading', { name: 'Most voted' })).toBeVisible();
  });
});

test('signs out', async ({ page, user }) => {
  await page.goto('/');
  await expect(page.getByText(user.userId)).toBeVisible();

  await page.getByRole('button', { name: 'Sign out' }).click();

  // The app stays readable, signed out.
  await expect(page.getByRole('banner').getByRole('button', { name: 'Sign in' })).toBeVisible();
  await expect(page.getByRole('heading', { level: 1, name: 'Settle it.' })).toBeVisible();
  // Signed out for good: a reload doesn't bring the session back.
  await page.reload();
  await expect(page.getByRole('banner').getByRole('button', { name: 'Sign in' })).toBeVisible();
});

test("counts other users' votes without showing them as mine", async ({
  page,
  api,
  playwright,
}) => {
  const debate = DebateSchema.parse(
    await (await api.post('/debates', { data: { sideA: unique('Cake'), sideB: 'Pie' } })).json(),
  );
  const name = unique('Trifle');
  const other = await anotherUser(playwright);
  await other.post(`/debates/${debate.slug}/things`, { data: { name, lean: 'definitely_a' } });
  await other.dispose();

  await page.goto(`/d/${debate.slug}/results`);
  await page.getByRole('button', { name: new RegExp(`^${name}`) }).click();

  const card = page.getByRole('article', { name });
  await expect(card.getByRole('slider')).toHaveAttribute('aria-valuetext', 'Not voted yet');
  await expect(card).toContainText(`1 vote: 100% lean ${debate.sideA}. Where do you stand?`);
});
