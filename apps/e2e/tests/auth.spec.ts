import { randomUUID } from 'node:crypto';
import { DebateSchema } from '@app/shared';
import { anotherUser, expect, test, unique } from './fixtures.ts';

test.describe('signed out', () => {
  test.use({ signedIn: false });

  test('shows the sign-in screen, then the app after signing in', async ({ page, capture }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible();
    await capture('sign-in');

    await page.getByLabel('User ID').fill(`e2e-signin-${randomUUID()}`);
    await page.getByRole('button', { name: 'Sign in' }).click();

    await expect(page.getByRole('heading', { level: 1, name: 'Settle it.' })).toBeVisible();

    // The session is an HttpOnly cookie on the web app's origin, so it survives a reload.
    const cookies = await page.context().cookies();
    expect(cookies.find((cookie) => cookie.name === 'app_dev_session')?.httpOnly).toBe(true);
    await page.reload();
    await expect(page.getByRole('heading', { level: 1, name: 'Settle it.' })).toBeVisible();
  });
});

test('signs out', async ({ page, user }) => {
  await page.goto('/');
  await expect(page.getByText(user.userId)).toBeVisible();

  await page.getByRole('button', { name: 'Sign out' }).click();

  await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible();
  // Signed out for good: a reload doesn't bring the session back.
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible();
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
  await other.post(`/debates/${debate.slug}/things`, { data: { name, side: 'a' } });
  await other.dispose();

  await page.goto(`/d/${debate.slug}`);

  const card = page.getByRole('article', { name });
  await expect(card.getByRole('button', { name: `${debate.sideA} 1 vote` })).toHaveAttribute(
    'aria-pressed',
    'false',
  );
  await expect(card.getByText('1 vote so far. Which is it?')).toBeVisible();
});
