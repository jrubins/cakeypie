import { DebateSchema, ThingSchema, type Debate, type Lean } from '@app/shared';
import type { APIRequestContext } from '@playwright/test';
import { anotherUser, expect, test, unique } from './fixtures.ts';

/** A unique debate side (sides are at most 40 characters). */
const side = (label: string) => unique(label).slice(0, 40);

async function startDebate(api: APIRequestContext, sideA = side('Cake'), sideB = 'Pie') {
  const res = await api.post('/debates', { data: { sideA, sideB } });
  return DebateSchema.parse(await res.json());
}

async function addThing(api: APIRequestContext, debate: Debate, name: string, lean?: Lean) {
  const res = await api.post(`/debates/${debate.slug}/things`, { data: { name, lean } });
  return ThingSchema.parse(await res.json());
}

test.describe('home page', () => {
  test('features the original debate', async ({ page, capture }) => {
    await page.goto('/');

    await expect(page.getByRole('heading', { level: 1, name: 'Settle it.' })).toBeVisible();
    await expect(page.getByRole('link', { name: /The original\s*Cake or Pie\?/ })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Newest debates' })).toHaveCount(0);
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

test.describe('vote tab', () => {
  test('votes one thing at a time, says why, and moves on', async ({
    page,
    api,
    playwright,
    capture,
  }) => {
    const debate = await startDebate(api);
    const done = await addThing(api, debate, unique('Victoria sponge'), 'definitely_a');
    const older = await addThing(api, debate, unique('Bakewell tart'));
    // Someone else has voted on the newest thing already: this user's vote joins theirs.
    const other = await anotherUser(playwright);
    const newest = await addThing(other, debate, unique('Jaffa Cake'), 'mostly_a');
    await other.dispose();
    await page.goto(`/d/${debate.slug}`);

    // The newest thing not voted on comes first, with everyone's votes hidden.
    await expect(page.getByText('1 of 3 voted on')).toBeVisible();
    const card = page.getByRole('article', { name: newest.name });
    await expect(card.getByRole('img', { name: /% / })).toHaveCount(0);
    await capture('vote');

    // The handle waits in the middle; one step left is "Mostly" the first side, which locks
    // in as the vote after a moment, and only then do the results show.
    await card.getByRole('slider').focus();
    await page.keyboard.press('ArrowLeft');
    await expect(
      card.getByText(`Locking in Mostly ${debate.sideA}… slide to change`),
    ).toBeVisible();
    await expect(card.getByRole('img', { name: /% / })).toHaveCount(0);
    await capture('vote-lock-in');
    await expect(card).toContainText(`You said Mostly ${debate.sideA}. So does 1 other.`);
    await expect(card.getByRole('img', { name: `100% ${debate.sideA}, 0% Pie` })).toBeVisible();
    await expect(page.getByText('2 of 3 voted on')).toBeVisible();

    const reason = unique('Sponge base, so cake');
    await card.getByLabel(/Why\?/).fill(reason);
    await card.getByRole('button', { name: 'Save reason' }).click();
    await expect(card.getByText(reason)).toBeVisible();
    await capture('vote-after');

    await page.getByRole('button', { name: `Next: ${older.name}` }).click();
    await expect(page.getByRole('article', { name: older.name })).toBeVisible();
    await expect(page.getByRole('article', { name: done.name })).toHaveCount(0);

    // Skipping the last one leaves it to come back to.
    await page.getByRole('button', { name: 'Skip for now' }).click();
    await expect(page.getByText('You skipped 1 thing.')).toBeVisible();
    await page.getByRole('button', { name: 'Go back to it' }).click();
    // Tapping the waiting handle picks "Can't decide".
    const olderCard = page.getByRole('article', { name: older.name });
    await olderCard.getByRole('slider').click();
    await page.getByRole('button', { name: 'Done' }).click();
    await expect(page.getByText('You’ve voted on everything.')).toBeVisible();
    await capture('vote-done');
  });

  test('adds a thing with a vote', async ({ page, api, playwright, capture }) => {
    const debate = await startDebate(api);
    const other = await anotherUser(playwright);
    const name = unique('Cheesecake');
    await addThing(other, debate, name, 'definitely_a');
    await other.dispose();
    await page.goto(`/d/${debate.slug}`);

    // Added under another spelling, the vote goes to the existing thing.
    await page.getByRole('button', { name: '+ Add a thing' }).click();
    await page.getByLabel(`Add something: is it ${debate.sideA} or Pie?`).fill(name.toUpperCase());
    // The same five-step slider as voting: two steps left is "Definitely" the first side.
    await page
      .getByRole('slider', {
        name: `${name.toUpperCase()}: ${debate.sideA} or Pie?`,
        exact: true,
      })
      .focus();
    await page.keyboard.press('ArrowLeft');
    await page.keyboard.press('ArrowLeft');
    const add = page.getByRole('button', { name: `Add as Definitely ${debate.sideA}` });
    await expect(add).toBeVisible();
    await capture('add-thing');
    await add.click();

    // The card asking about it now shows the vote.
    await expect(page.getByRole('article', { name })).toContainText(
      `You said Definitely ${debate.sideA}. So does 1 other.`,
    );
  });

  test('shows a validation error for an empty name', async ({ page, api }) => {
    const debate = await startDebate(api);
    await page.goto(`/d/${debate.slug}`);

    // With nothing to vote on, the form is already open.
    await expect(page.getByText('Nothing to vote on yet.')).toBeVisible();
    await page.getByRole('button', { name: 'Add without voting' }).click();

    await expect(page.getByText('Name is required')).toBeVisible();
  });

  test('shows the picture, credited', async ({ page, api }) => {
    const debate = await startDebate(api);
    const name = unique('Victoria sponge');
    await api.post(`/debates/${debate.slug}/things`, {
      data: {
        name,
        imageUrl: 'https://images.example/cake.png',
        sourceUrl: 'https://www.example.com/recipes/victoria-sponge',
      },
    });

    await page.goto(`/d/${debate.slug}`);

    const card = page.getByRole('article', { name });
    const image = card.getByRole('img', { name });
    await expect(image).toBeVisible();
    // The picture loaded (the site's own copy), rather than showing a broken image.
    await expect.poll(() => image.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(480);
    await expect(card.getByRole('link', { name: 'example.com' })).toHaveAttribute(
      'href',
      'https://www.example.com/recipes/victoria-sponge',
    );
  });

  test('works on a phone', async ({ page, api, capture }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const debate = await startDebate(api, side('Hot dog'), 'Sandwich');
    await addThing(api, debate, unique('Corn dog'), 'definitely_a');
    const burrito = await addThing(api, debate, unique('Burrito'));
    await page.goto(`/d/${debate.slug}`);

    const card = page.getByRole('article', { name: burrito.name });
    await card.getByRole('slider').focus();
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowRight');
    await expect(
      card.getByRole('img', { name: `0% ${debate.sideA}, 100% Sandwich` }),
    ).toBeVisible();
    await capture('vote-phone');

    await page.getByRole('link', { name: 'Results' }).click();
    await expect(page.getByRole('list', { name: 'Results' }).getByRole('listitem')).toHaveCount(2);
    await capture('results-phone');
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

test.describe('results tab', () => {
  test('lists every thing, and opens one to vote on the slider and say why', async ({
    page,
    api,
    capture,
  }) => {
    const debate = await startDebate(api);
    const plain = await addThing(api, debate, unique('Bakewell tart'));
    const thing = await addThing(api, debate, unique('Pop-Tart'));
    await page.goto(`/d/${debate.slug}/results`);

    const results = page.getByRole('list', { name: 'Results' });
    await expect(results.getByRole('button', { name: new RegExp(`^${plain.name}`) })).toContainText(
      'No votes yet · not voted',
    );
    await results.getByRole('button', { name: new RegExp(`^${thing.name}`) }).click();
    const card = page.getByRole('article', { name: thing.name });
    const slider = card.getByRole('slider', { name: `${thing.name}: ${debate.sideA} or Pie?` });

    // The handle waits in the middle; one step right is "Mostly Pie".
    await slider.focus();
    await page.keyboard.press('ArrowRight');
    await expect(card).toContainText('You said Mostly Pie. You’re the first to say so.');

    const reason = unique('Frosting on top, but it is pastry');
    await card.getByLabel(/Why\?/).fill(reason);
    await card.getByRole('button', { name: 'Save reason' }).click();
    await expect(card.getByText(reason)).toBeVisible();

    // Moving along the same side keeps the reason.
    await slider.focus();
    await page.keyboard.press('ArrowRight');
    await expect(card).toContainText('You said Definitely Pie.');
    await expect(card.getByRole('button', { name: 'Edit your reason' })).toBeVisible();
    await card.getByRole('button', { name: '1 reason' }).click();
    // Named, with the step they chose.
    await expect(card.getByRole('listitem')).toContainText('Definitely Pie');
    await expect(card.getByRole('listitem')).toContainText(reason);
    await capture('results');

    // Crossing to the other side drops it: it argued for Pie.
    await slider.focus();
    await page.keyboard.press('ArrowLeft');
    await page.keyboard.press('ArrowLeft');
    await page.keyboard.press('ArrowLeft');
    await expect(card).toContainText(`You said Mostly ${debate.sideA}.`);
    await expect(card.getByLabel(/Why\?/)).toHaveValue('');
    await expect(card.getByRole('button', { name: '1 reason' })).toHaveCount(0);

    await card.getByRole('button', { name: 'Take back my vote' }).click();
    await expect(card).toContainText('No votes yet. Be the first.');
  });

  test("shows other people's votes as they come in", async ({ page, api, playwright }) => {
    const debate = await startDebate(api);
    const thing = await addThing(api, debate, unique('Trifle'));
    await page.goto(`/d/${debate.slug}/results`);
    const row = page.getByRole('button', { name: new RegExp(`^${thing.name}`) });
    await expect(row).toContainText('No votes yet');

    const other = await anotherUser(playwright);
    await other.put(`/things/${thing.id}/vote`, { data: { lean: 'definitely_b' } });
    await other.dispose();

    // No reload: the page refreshes itself.
    await expect(row).toContainText('1 vote', { timeout: 15_000 });
    await expect(row.getByRole('img', { name: `0% ${debate.sideA}, 100% Pie` })).toBeVisible();
  });
});

test('stats page sums up the votes', async ({ page, api, playwright, capture }) => {
  const debate = await startDebate(api);
  const cheesecake = await addThing(api, debate, 'Cheesecake', 'definitely_a');
  const quiche = await addThing(api, debate, 'Quiche', 'definitely_b');
  const jaffa = await addThing(api, debate, 'Jaffa Cake', 'definitely_a');
  await addThing(api, debate, 'Pork pie', 'definitely_b');
  for (const jaffaSide of ['b', 'b', 'a'] as const) {
    const voter = await anotherUser(playwright);
    await voter.put(`/things/${cheesecake.id}/vote`, { data: { lean: 'definitely_a' } });
    await voter.put(`/things/${quiche.id}/vote`, { data: { lean: 'mostly_b' } });
    await voter.put(`/things/${jaffa.id}/vote`, { data: { lean: `definitely_${jaffaSide}` } });
    await voter.dispose();
  }
  // The chart springs in from script, which the screenshot can't pause: show it settled.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(`/d/${debate.slug}/results`);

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
  // This user added all four with a vote. Others agree on Cheesecake and Quiche, mostly
  // disagree on Jaffa Cake, and haven't voted on Pork pie.
  const yours = page.getByText('You agree with everyone else on 2 of 3');
  await expect(yours).toBeVisible();
  await expect(page.getByText('Your hottest take:')).toContainText(
    'Jaffa Cake. Only 33% of the others agree.',
  );
  await capture('debate-stats');

  // Arrowing to a thing in the chart shows its split, its votes and this user's own vote.
  await page.getByRole('img', { name: /Share of votes for/ }).focus();
  await page.keyboard.press('Home');
  await expect(page.getByRole('status').filter({ hasText: 'Cheesecake' })).toBeAttached();
  await capture('debate-stats-tooltip');
});
