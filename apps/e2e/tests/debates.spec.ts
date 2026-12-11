import { DebateSchema, ThingSchema, type Debate, type Side } from '@app/shared';
import type { APIRequestContext } from '@playwright/test';
import { anotherUser, expect, test, unique } from './fixtures.ts';

/** A unique debate side (sides are at most 40 characters). */
const side = (label: string) => unique(label).slice(0, 40);

async function startDebate(api: APIRequestContext, sideA = side('Cake'), sideB = 'Pie') {
  const res = await api.post('/debates', { data: { sideA, sideB } });
  return DebateSchema.parse(await res.json());
}

async function addThing(api: APIRequestContext, debate: Debate, name: string, vote: Side) {
  const res = await api.post(`/debates/${debate.slug}/things`, { data: { name, side: vote } });
  return ThingSchema.parse(await res.json());
}

test.describe('home page', () => {
  test('features the original debate and lists others', async ({ page, api, capture }) => {
    const debate = await startDebate(api, side('Hot dog'), 'Sandwich');
    await addThing(api, debate, unique('Footlong'), 'b');
    await page.goto('/');

    await expect(page.getByRole('heading', { level: 1, name: 'Settle it.' })).toBeVisible();
    await expect(page.getByRole('link', { name: /The original\s*Cake or Pie\?/ })).toBeVisible();
    await expect(page.getByRole('link', { name: `${debate.sideA} vs Sandwich` })).toContainText(
      '1 thing · 1 vote',
    );
    await capture('home');
  });

  test('starts a debate and goes to it', async ({ page }) => {
    const sideA = side('Soup');
    await page.goto('/');

    await page.getByLabel('First side').fill(sideA);
    await page.getByLabel('Second side').fill('Stew');
    await page.getByRole('button', { name: 'Start debate' }).click();

    await expect(page.getByRole('heading', { level: 1, name: `${sideA} or Stew?` })).toBeVisible();
    await expect(page.getByText('Nothing to vote on yet.')).toBeVisible();
  });

  test('refuses a debate with the same side twice', async ({ page }) => {
    await page.goto('/');

    await page.getByLabel('First side').fill('Pie');
    await page.getByLabel('Second side').fill('pie');
    await page.getByRole('button', { name: 'Start debate' }).click();

    await expect(page.getByText('Pick two different sides')).toBeVisible();
  });
});

test.describe('debate page', () => {
  test('adds a thing with a vote, and shows how many agree', async ({
    page,
    api,
    playwright,
    capture,
  }) => {
    const debate = await startDebate(api);
    // Someone else has voted on a thing already: this user's vote joins theirs.
    const other = await anotherUser(playwright);
    const name = unique('Cheesecake');
    await addThing(other, debate, name, 'a');
    await other.dispose();
    await page.goto(`/d/${debate.slug}`);

    // Added under another spelling, the vote goes to the existing thing.
    await page.getByLabel(`Add something: is it ${debate.sideA} or Pie?`).fill(name.toUpperCase());
    await page.getByRole('button', { name: `It’s ${debate.sideA}` }).click();

    const card = page.getByRole('article', { name });
    await expect(card).toContainText(`You said ${debate.sideA}. Everyone agrees.`);
    await expect(card.getByRole('button', { name: `${debate.sideA} 2 votes` })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await expect(page.getByRole('textbox')).toHaveValue('');
    await capture('debate-after-vote');
  });

  test('changes and takes back a vote', async ({ page, api }) => {
    const debate = await startDebate(api);
    const thing = await addThing(api, debate, unique('Pop-Tart'), 'a');
    await page.goto(`/d/${debate.slug}`);
    const card = page.getByRole('article', { name: thing.name });

    await card.getByRole('button', { name: 'Pie 0 votes' }).click();
    await expect(card).toContainText('You said Pie. You’re the first to vote.');
    await expect(card.getByRole('button', { name: `${debate.sideA} 0 votes` })).toBeVisible();

    await card.getByRole('button', { name: 'Pie 1 vote' }).click();
    await expect(card).toContainText('No votes yet. Be the first.');
  });

  test('shows a validation error for an empty name', async ({ page, api }) => {
    const debate = await startDebate(api);
    await page.goto(`/d/${debate.slug}`);

    await page.getByRole('button', { name: 'It’s Pie' }).click();

    await expect(page.getByText('Name is required')).toBeVisible();
  });

  test('works on a phone', async ({ page, api, capture }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const debate = await startDebate(api, side('Hot dog'), 'Sandwich');
    await addThing(api, debate, unique('Corn dog'), 'a');
    await addThing(api, debate, unique('Burrito'), 'b');
    await page.goto(`/d/${debate.slug}`);

    await expect(page.getByRole('article')).toHaveCount(2);
    await capture('debate-phone');
  });

  test.describe(() => {
    // The browser reports the API's 404 for the missing debate as a console error.
    test.use({ expectedConsoleErrors: [/status of 404 \(Not Found\)/] });

    test("shows a not-found page for a debate that doesn't exist", async ({ page }) => {
      await page.goto('/d/no-such-debate-anywhere');

      await expect(page.getByText('That page or debate doesn’t exist.')).toBeVisible();
    });
  });
});

test('shows pictures above the vote buttons, and things nobody has voted on', async ({
  page,
  api,
  capture,
}) => {
  const debate = await startDebate(api);
  const pictured = unique('Victoria sponge');
  const plain = unique('Bakewell tart');
  await api.post(`/debates/${debate.slug}/things`, { data: { name: plain } });
  await api.post(`/debates/${debate.slug}/things`, {
    data: {
      name: pictured,
      side: 'a',
      imageUrl: 'https://images.example/cake.png',
      sourceUrl: 'https://www.example.com/recipes/victoria-sponge',
    },
  });

  await page.goto(`/d/${debate.slug}`);

  const card = page.getByRole('article', { name: pictured });
  const image = card.getByRole('img', { name: pictured });
  await expect(image).toBeVisible();
  // The picture loaded (the site's own copy), rather than showing a broken image.
  await expect.poll(() => image.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(480);
  await expect(card.getByRole('link', { name: 'example.com' })).toHaveAttribute(
    'href',
    'https://www.example.com/recipes/victoria-sponge',
  );
  const unvoted = page.getByRole('article', { name: plain });
  await expect(unvoted.getByText('No votes yet. Be the first.')).toBeVisible();
  await expect(unvoted.getByRole('img', { name: plain })).toHaveCount(0);
  await capture('debate-with-image');
});

test('stats page sums up the votes', async ({ page, api, playwright, capture }) => {
  const debate = await startDebate(api);
  const cheesecake = await addThing(api, debate, 'Cheesecake', 'a');
  const quiche = await addThing(api, debate, 'Quiche', 'b');
  const jaffa = await addThing(api, debate, 'Jaffa Cake', 'a');
  await addThing(api, debate, 'Pork pie', 'b');
  for (const jaffaSide of ['b', 'b', 'a'] as const) {
    const voter = await anotherUser(playwright);
    await voter.put(`/things/${cheesecake.id}/vote`, { data: { side: 'a' } });
    await voter.put(`/things/${quiche.id}/vote`, { data: { side: 'b' } });
    await voter.put(`/things/${jaffa.id}/vote`, { data: { side: jaffaSide } });
    await voter.dispose();
  }
  await page.goto(`/d/${debate.slug}`);

  await page.getByRole('link', { name: 'Stats' }).click();

  await expect(page).toHaveURL(new RegExp(`/d/${debate.slug}/stats$`));
  const highlights = page.getByRole('region', { name: 'Highlights' });
  await expect(highlights.getByRole('region', { name: `Most ${debate.sideA}` })).toContainText(
    'Cheesecake',
  );
  await expect(highlights.getByRole('region', { name: 'Most Pie' })).toContainText('Quiche');
  await expect(highlights.getByRole('region', { name: 'Most divisive' })).toContainText(
    'Jaffa Cake',
  );
  await expect(page.getByRole('img', { name: /Share of votes for/ })).toBeVisible();
  await capture('debate-stats');
});
