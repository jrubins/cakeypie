import {
  ApiErrorSchema,
  DebateSchema,
  ReasonSchema,
  StatsSchema,
  ThingSchema,
  type Debate,
  type Lean,
  type Thing,
} from '@app/shared';
import request from 'supertest';
import { afterAll, describe, expect, it } from 'vitest';
import { gradientPng } from '../src/features/images/image-fixtures.ts';
import { bearer, createTestApp, TEST_IMAGE_URL, unique, uniqueUserId } from './helpers.ts';

const { app, db } = createTestApp();

afterAll(async () => {
  await db.close();
});

/** A unique debate side: sides are at most 40 characters, so a shortened `unique()`. */
const side = (label: string) => unique(label).slice(0, 40);

/** Signs in as a brand-new user for one test. */
async function asNewUser() {
  return bearer(uniqueUserId());
}

/** Starts a debate only this test uses. */
async function startDebate(auth: string, sideA = side('Cake'), sideB = 'Pie'): Promise<Debate> {
  const res = await request(app)
    .post('/debates')
    .set('Authorization', auth)
    .send({ sideA, sideB })
    .expect(201);
  return DebateSchema.parse(res.body);
}

async function addThing(auth: string, debate: Debate, name: string, lean: Lean): Promise<Thing> {
  const res = await request(app)
    .post(`/debates/${debate.slug}/things`)
    .set('Authorization', auth)
    .send({ name, lean })
    .expect(201);
  return ThingSchema.parse(res.body);
}

async function vote(auth: string, id: number, lean: Lean): Promise<Thing> {
  const res = await request(app)
    .put(`/things/${id}/vote`)
    .set('Authorization', auth)
    .send({ lean })
    .expect(200);
  return ThingSchema.parse(res.body);
}

async function listThings(auth: string, debate: Debate): Promise<Thing[]> {
  const res = await request(app)
    .get(`/debates/${debate.slug}/things`)
    .set('Authorization', auth)
    .expect(200);
  return ThingSchema.array().parse(res.body);
}

async function stats(auth: string, debate: Debate) {
  const res = await request(app)
    .get(`/debates/${debate.slug}/stats`)
    .set('Authorization', auth)
    .expect(200);
  return StatsSchema.parse(res.body);
}

describe('debates API', () => {
  it('always has the original Cake vs Pie debate', async () => {
    const auth = await asNewUser();
    const res = await request(app).get('/debates/cake-vs-pie').set('Authorization', auth);
    expect(DebateSchema.parse(res.body)).toMatchObject({ sideA: 'Cake', sideB: 'Pie' });
  });

  it('starts a debate, trimming its sides', async () => {
    const auth = await asNewUser();
    const sideA = side('Hot dog');

    const debate = await startDebate(auth, `  ${sideA} `, ' Sandwich');

    expect(debate).toMatchObject({ sideA, sideB: 'Sandwich', thingCount: 0, voteCount: 0 });
    expect(debate.slug).toMatch(/^hot-dog-[a-z0-9-]+-vs-sandwich$/);
    const list = await request(app).get('/debates').set('Authorization', auth).expect(200);
    expect(DebateSchema.array().parse(list.body)).toContainEqual(debate);
  });

  it('lists the newest debates first', async () => {
    const auth = await asNewUser();
    const older = await startDebate(auth);
    const newer = await startDebate(auth);

    const list = await request(app).get('/debates').set('Authorization', auth).expect(200);
    const ids = DebateSchema.array()
      .parse(list.body)
      .map((d) => d.id);
    expect(ids).toContain(older.id);
    expect(ids).toContain(newer.id);
    expect(ids.indexOf(newer.id)).toBeLessThan(ids.indexOf(older.id));
  });

  it("returns the existing debate rather than duplicating it, in either side's order", async () => {
    const auth = await asNewUser();
    const sideA = side('Soup');
    const debate = await startDebate(auth, sideA, 'Stew');

    expect(await startDebate(auth, sideA.toUpperCase(), ' stew ')).toEqual(debate);
    expect(await startDebate(await asNewUser(), 'Stew', sideA)).toEqual(debate);
  });

  it('numbers debates whose different sides share a URL name', async () => {
    const auth = await asNewUser();
    const name = side('C');
    const first = await startDebate(auth, `${name}++`.slice(-40), 'Java');

    const second = await startDebate(auth, name, 'Java');

    expect(second.slug).toBe(`${first.slug}-2`);
    expect(second).toMatchObject({ sideA: name, sideB: 'Java' });
  });

  it('counts things and votes per debate', async () => {
    const auth = await asNewUser();
    const debate = await startDebate(auth);
    const thing = await addThing(auth, debate, unique('Cheesecake'), 'definitely_a');
    await vote(await asNewUser(), thing.id, 'definitely_b');
    await addThing(auth, debate, unique('Quiche'), 'definitely_b');

    const res = await request(app).get(`/debates/${debate.slug}`).set('Authorization', auth);

    expect(DebateSchema.parse(res.body)).toMatchObject({ thingCount: 2, voteCount: 3 });
  });

  it('rejects a debate with the same side twice', async () => {
    const auth = await asNewUser();
    const res = await request(app)
      .post('/debates')
      .set('Authorization', auth)
      .send({ sideA: 'Pie', sideB: ' PIE ' })
      .expect(400);
    expect(ApiErrorSchema.parse(res.body).error.code).toBe('validation_error');
  });

  it('returns 404 for a missing debate', async () => {
    const auth = await asNewUser();
    const res = await request(app)
      .get(`/debates/no-such-debate-${uniqueUserId()}/things`)
      .set('Authorization', auth)
      .expect(404);
    expect(ApiErrorSchema.parse(res.body).error.code).toBe('not_found');
  });

  it('lets anyone read, without a vote of their own', async () => {
    const auth = await asNewUser();
    const debate = await startDebate(auth);
    const thing = await addThing(auth, debate, unique('Trifle'), 'definitely_a');

    const debates = await request(app).get('/debates').expect(200);
    expect(
      DebateSchema.array()
        .parse(debates.body)
        .map((d) => d.id),
    ).toContain(debate.id);
    await request(app).get(`/debates/${debate.slug}`).expect(200);
    const things = await request(app).get(`/debates/${debate.slug}/things`).expect(200);
    expect(ThingSchema.array().parse(things.body)).toContainEqual({
      ...thing,
      myVote: null,
      myLean: null,
    });
    const one = await request(app).get(`/things/${thing.id}`).expect(200);
    expect(ThingSchema.parse(one.body).myVote).toBeNull();
    await request(app).get(`/debates/${debate.slug}/stats`).expect(200);
  });

  it('requires sign-in to change anything', async () => {
    const auth = await asNewUser();
    const debate = await startDebate(auth);
    const thing = await addThing(auth, debate, unique('Trifle'), 'definitely_a');

    await request(app)
      .post('/debates')
      .send({ sideA: side('Cake'), sideB: 'Pie' })
      .expect(401);
    await request(app)
      .post(`/debates/${debate.slug}/things`)
      .send({ name: unique('Tart'), lean: 'definitely_b' })
      .expect(401);
    await request(app).put(`/things/${thing.id}/vote`).send({ lean: 'definitely_b' }).expect(401);
    await request(app).delete(`/things/${thing.id}/vote`).expect(401);
  });
});

describe('things API', () => {
  it("adds a thing with the adder's vote, trimming its name", async () => {
    const auth = await asNewUser();
    const debate = await startDebate(auth);
    const name = unique('Cheesecake');

    const thing = await addThing(auth, debate, `  ${name} `, 'definitely_a');

    expect(thing).toMatchObject({ debateId: debate.id, name, aVotes: 1, bVotes: 0, myVote: 'a' });
    expect(await listThings(auth, debate)).toContainEqual(thing);
  });

  it('keeps things in their own debate', async () => {
    const auth = await asNewUser();
    const debate = await startDebate(auth);
    const other = await startDebate(auth);
    const thing = await addThing(auth, debate, unique('Tart'), 'definitely_a');

    expect((await listThings(auth, other)).map((t) => t.id)).not.toContain(thing.id);
  });

  it('shows things to everyone, with their own vote only', async () => {
    const adder = await asNewUser();
    const debate = await startDebate(adder);
    const thing = await addThing(adder, debate, unique('Quiche'), 'definitely_b');

    const seen = (await listThings(await asNewUser(), debate)).find((t) => t.id === thing.id);

    expect(seen).toMatchObject({ bVotes: 1, myVote: null });
  });

  it("doesn't duplicate a thing added again under another spelling", async () => {
    const auth = await asNewUser();
    const debate = await startDebate(auth);
    const name = unique('Jaffa Cake');
    const thing = await addThing(auth, debate, name, 'definitely_a');

    const again = await addThing(
      await asNewUser(),
      debate,
      `  ${name.toUpperCase()}`,
      'definitely_b',
    );

    expect(again).toMatchObject({ id: thing.id, name, aVotes: 1, bVotes: 1, myVote: 'b' });
  });

  it('lists newest things first', async () => {
    const auth = await asNewUser();
    const debate = await startDebate(auth);
    const older = await addThing(auth, debate, unique('Older'), 'definitely_a');
    const newer = await addThing(auth, debate, unique('Newer'), 'definitely_a');

    const ids = (await listThings(auth, debate)).map((t) => t.id);
    expect(ids.indexOf(newer.id)).toBeLessThan(ids.indexOf(older.id));
  });

  it('counts one vote per user, which they can change and withdraw', async () => {
    const adder = await asNewUser();
    const voter = await asNewUser();
    const debate = await startDebate(adder);
    const thing = await addThing(adder, debate, unique('Moon pie'), 'definitely_b');

    expect(await vote(voter, thing.id, 'definitely_a')).toMatchObject({
      aVotes: 1,
      bVotes: 1,
      myVote: 'a',
    });
    // Voting again replaces the vote rather than adding one.
    expect(await vote(voter, thing.id, 'definitely_a')).toMatchObject({ aVotes: 1, bVotes: 1 });
    expect(await vote(voter, thing.id, 'definitely_b')).toMatchObject({
      aVotes: 0,
      bVotes: 2,
      myVote: 'b',
    });

    const res = await request(app)
      .delete(`/things/${thing.id}/vote`)
      .set('Authorization', voter)
      .expect(200);
    expect(ThingSchema.parse(res.body)).toMatchObject({ aVotes: 0, bVotes: 1, myVote: null });
  });

  it('gets one thing', async () => {
    const auth = await asNewUser();
    const thing = await addThing(auth, await startDebate(auth), unique('Pop-Tart'), 'definitely_b');

    const res = await request(app).get(`/things/${thing.id}`).set('Authorization', auth);

    expect(ThingSchema.parse(res.body)).toEqual(thing);
  });

  it('returns 404 for a missing thing', async () => {
    const auth = await asNewUser();
    const res = await request(app)
      .put('/things/2147483647/vote')
      .set('Authorization', auth)
      .send({ lean: 'definitely_a' })
      .expect(404);
    expect(ApiErrorSchema.parse(res.body).error.code).toBe('not_found');
    await request(app).get('/things/2147483647').set('Authorization', auth).expect(404);
  });

  it('rejects an invalid thing or vote', async () => {
    const auth = await asNewUser();
    const debate = await startDebate(auth);
    const thing = await addThing(auth, debate, unique('Tart'), 'definitely_a');

    for (const body of [
      { name: '', lean: 'definitely_a' },
      { name: unique('Pasty'), lean: 'c' },
    ]) {
      const res = await request(app)
        .post(`/debates/${debate.slug}/things`)
        .set('Authorization', auth)
        .send(body)
        .expect(400);
      expect(ApiErrorSchema.parse(res.body).error.code).toBe('validation_error');
    }
    await request(app)
      .put(`/things/${thing.id}/vote`)
      .set('Authorization', auth)
      .send({ lean: 'cake' })
      .expect(400);
  });
});

describe('stats API', () => {
  it("sums up everyone's votes in one debate", async () => {
    const auth = await asNewUser();
    const debate = await startDebate(auth);
    const cheesecake = await addThing(auth, debate, unique('Cheesecake'), 'definitely_a');
    const quiche = await addThing(auth, debate, unique('Quiche'), 'definitely_b');
    const jaffa = await addThing(auth, debate, unique('Jaffa'), 'definitely_a');
    // "Mostly" counts for its side like "definitely"; "undecided" for neither.
    for (const jaffaLean of ['mostly_b', 'definitely_b', 'mostly_a'] as const) {
      const voter = await asNewUser();
      await vote(voter, cheesecake.id, 'definitely_a');
      await vote(voter, quiche.id, 'definitely_b');
      await vote(voter, jaffa.id, jaffaLean);
    }
    await vote(await asNewUser(), quiche.id, 'undecided');
    // Another debate's votes don't count.
    await addThing(auth, await startDebate(auth), unique('Elsewhere'), 'definitely_a');

    const result = await stats(auth, debate);

    const tally = (thing: Thing, aVotes: number, bVotes: number) => ({
      id: thing.id,
      name: thing.name,
      aVotes,
      bVotes,
    });
    expect(result).toEqual({
      totals: { things: 3, votes: 13, aVotes: 6, bVotes: 6 },
      // Ranked by votes for a side: the undecided vote on quiche doesn't lift it.
      mostVoted: [tally(cheesecake, 4, 0), tally(quiche, 0, 4), tally(jaffa, 2, 2)],
      mostA: tally(cheesecake, 4, 0),
      mostB: tally(quiche, 0, 4),
      mostDivisive: tally(jaffa, 2, 2),
    });
  });
});

describe('slider votes', () => {
  it('counts the votes at each step, and each voter sees their own', async () => {
    const auth = await asNewUser();
    const debate = await startDebate(auth);
    const thing = await addThing(auth, debate, unique('Pavlova'), 'definitely_a');

    const seen: Record<string, Thing> = {};
    for (const lean of ['mostly_a', 'undecided', 'mostly_b', 'definitely_b'] as const) {
      seen[lean] = await vote(await asNewUser(), thing.id, lean);
    }

    expect(seen.mostly_b).toMatchObject({ myLean: 'mostly_b', myVote: 'b' });
    expect(seen.undecided).toMatchObject({ myLean: 'undecided', myVote: null });
    expect(seen.definitely_b).toMatchObject({
      aVotes: 2,
      bVotes: 2,
      leanVotes: { definitely_a: 1, mostly_a: 1, undecided: 1, mostly_b: 1, definitely_b: 1 },
    });
    expect((await listThings(auth, debate)).find((t) => t.id === thing.id)).toMatchObject({
      myLean: 'definitely_a',
      myVote: 'a',
    });
  });

  it('moves a vote along the slider without adding one', async () => {
    const auth = await asNewUser();
    const thing = await addThing(auth, await startDebate(auth), unique('Flan'), 'mostly_a');

    expect(await vote(auth, thing.id, 'undecided')).toMatchObject({
      aVotes: 0,
      bVotes: 0,
      leanVotes: { mostly_a: 0, undecided: 1 },
    });
  });
});

describe('reasons', () => {
  async function voteWithReason(auth: string, id: number, lean: Lean, reason: string) {
    const res = await request(app)
      .put(`/things/${id}/vote`)
      .set('Authorization', auth)
      .send({ lean, reason })
      .expect(200);
    return ThingSchema.parse(res.body);
  }

  async function listReasons(id: number) {
    const res = await request(app).get(`/things/${id}/reasons`).expect(200);
    return ReasonSchema.array().parse(res.body);
  }

  /** Signs a user in on the web (development sign-in), so the site saves who they are. */
  async function visitSignedIn(userId: string) {
    const signIn = await request(app).post('/auth/dev-session').send({ userId }).expect(200);
    const cookie = String(signIn.headers['set-cookie']).split(';')[0] ?? '';
    await request(app).get('/auth/session').set('Cookie', cookie).expect(200);
  }

  it('lists reasons for everyone, newest first, with who gave them', async () => {
    const adder = await asNewUser();
    const thing = await addThing(adder, await startDebate(adder), unique('Pie'), 'definitely_b');
    const first = unique('Pastry on top');
    const second = unique('Custard, so pudding');

    // This voter has visited the web app signed in, so the site knows their name (in
    // development sign-in, their user ID). The other never has.
    const named = uniqueUserId();
    await visitSignedIn(named);
    const voted = await voteWithReason(await bearer(named), thing.id, 'mostly_b', `  ${first} `);
    await voteWithReason(await asNewUser(), thing.id, 'undecided', second);

    expect(voted).toMatchObject({ myReason: first, reasonCount: 1 });
    // Read signed out: reasons are public.
    const reasons = await listReasons(thing.id);
    expect(reasons.map(({ lean, reason, author }) => ({ lean, reason, author }))).toEqual([
      { lean: 'undecided', reason: second, author: null },
      { lean: 'mostly_b', reason: first, author: named },
    ]);
    expect(Object.keys(reasons[0] ?? {}).sort()).toEqual(['author', 'lean', 'reason', 'updatedAt']);
  });

  it("lists things with each side's newest reason", async () => {
    const adder = await asNewUser();
    const debate = await startDebate(adder);
    const thing = await addThing(adder, debate, unique('Jaffa Cake'), 'undecided');
    await voteWithReason(await asNewUser(), thing.id, 'definitely_a', unique('Old cake'));
    const pie = unique('Pie');
    await voteWithReason(await asNewUser(), thing.id, 'mostly_b', pie);
    const cake = unique('New cake');
    await voteWithReason(await asNewUser(), thing.id, 'mostly_a', cake);

    const res = await request(app).get(`/debates/${debate.slug}/things`).expect(200);
    const listed = ThingSchema.array()
      .parse(res.body)
      .find((t) => t.id === thing.id);
    expect(listed?.reasonCount).toBe(3);
    expect(listed?.topReasons.map(({ lean, reason }) => ({ lean, reason }))).toEqual([
      { lean: 'mostly_a', reason: cake },
      { lean: 'mostly_b', reason: pie },
    ]);
  });

  it('gives a reason when adding a thing', async () => {
    const auth = await asNewUser();
    const debate = await startDebate(auth);
    const reason = unique('Layers');

    const res = await request(app)
      .post(`/debates/${debate.slug}/things`)
      .set('Authorization', auth)
      .send({ name: unique('Trifle'), lean: 'mostly_a', reason })
      .expect(201);

    expect(ThingSchema.parse(res.body)).toMatchObject({ myReason: reason, reasonCount: 1 });
  });

  it('replaces the reason with each vote: none, or empty, clears it', async () => {
    const auth = await asNewUser();
    const thing = await addThing(auth, await startDebate(auth), unique('Tart'), 'definitely_a');
    await voteWithReason(auth, thing.id, 'definitely_a', unique('Crumbly'));

    expect(await vote(auth, thing.id, 'definitely_b')).toMatchObject({
      myReason: null,
      reasonCount: 0,
    });
    await voteWithReason(auth, thing.id, 'definitely_b', unique('Fruit'));
    expect(await voteWithReason(auth, thing.id, 'definitely_b', '   ')).toMatchObject({
      myReason: null,
      reasonCount: 0,
    });
    expect(await listReasons(thing.id)).toEqual([]);
  });

  it('rejects a reason that is too long, and 404s for a missing thing', async () => {
    const auth = await asNewUser();
    const thing = await addThing(auth, await startDebate(auth), unique('Tart'), 'definitely_a');

    await request(app)
      .put(`/things/${thing.id}/vote`)
      .set('Authorization', auth)
      .send({ lean: 'mostly_a', reason: 'x'.repeat(281) })
      .expect(400);
    await request(app).get('/things/2147483647/reasons').expect(404);
  });
});

describe('adding without voting', () => {
  it('adds a thing with no votes, which is still listed', async () => {
    const auth = await asNewUser();
    const debate = await startDebate(auth);
    const name = unique('Trifle');

    const res = await request(app)
      .post(`/debates/${debate.slug}/things`)
      .set('Authorization', auth)
      .send({ name })
      .expect(201);
    const thing = ThingSchema.parse(res.body);

    expect(thing).toMatchObject({ name, aVotes: 0, bVotes: 0, myVote: null, imageUrl: null });
    expect(await listThings(auth, debate)).toContainEqual(thing);
    expect((await stats(auth, debate)).totals).toMatchObject({ things: 1, votes: 0 });
  });
});

describe('thing pictures', () => {
  /** The stored copy's file name, as the test app serves it at /images/<name>. */
  const storedName = (url: string) => new URL(url).pathname.replace('/api/images/', '');

  function addWithImage(auth: string, debate: Debate, body: object) {
    return request(app)
      .post(`/debates/${debate.slug}/things`)
      .set('Authorization', auth)
      .send(body);
  }

  it('keeps its own copy of the picture, credited to its source', async () => {
    const auth = await asNewUser();
    const debate = await startDebate(auth);
    const name = unique('Trifle');
    const sourceUrl = 'https://example.com/recipes/trifle';

    const res = await addWithImage(auth, debate, {
      name,
      lean: 'definitely_a',
      imageUrl: TEST_IMAGE_URL,
      sourceUrl,
    }).expect(201);
    const thing = ThingSchema.parse(res.body);

    expect(thing).toMatchObject({ name, aVotes: 1, myVote: 'a', sourceUrl });
    // Stored shrunk, as WebP (see image-resize.ts), not as the original PNG.
    expect(thing.imageUrl).toMatch(/^http:\/\/localhost:5173\/api\/images\/[\w-]+\.webp$/);
    const image = await request(app)
      .get(`/images/${storedName(thing.imageUrl ?? '')}`)
      .expect(200);
    expect(image.headers['content-type']).toBe('image/webp');
    const stored = Buffer.from(image.body as Buffer);
    expect(stored.length).toBeGreaterThan(0);
    expect(stored.length).toBeLessThan(gradientPng().length);

    // Anyone reading the debate sees the picture.
    const things = await request(app).get(`/debates/${debate.slug}/things`).expect(200);
    expect(ThingSchema.array().parse(things.body)).toContainEqual({
      ...thing,
      myVote: null,
      myLean: null,
    });
  });

  it("refuses a picture for a name that's taken, leaving that thing as it was", async () => {
    const auth = await asNewUser();
    const debate = await startDebate(auth);
    const name = unique('Trifle');
    const existing = await addThing(auth, debate, name, 'definitely_b');

    const res = await addWithImage(auth, debate, {
      name: `  ${name.toUpperCase()} `,
      imageUrl: TEST_IMAGE_URL,
    }).expect(409);

    expect(ApiErrorSchema.parse(res.body).error.code).toBe('conflict');
    expect(await listThings(auth, debate)).toContainEqual(existing);
  });

  it("adds nothing when the picture can't be used", async () => {
    const auth = await asNewUser();
    const debate = await startDebate(auth);
    for (const imageUrl of [
      'https://images.example/page.html',
      'https://images.example/missing.png',
      'https://images.example/to-private',
      'https://169.254.169.254/latest/meta-data',
    ]) {
      const name = unique('Trifle');
      const res = await addWithImage(auth, debate, { name, lean: 'definitely_a', imageUrl }).expect(
        422,
      );
      expect(ApiErrorSchema.parse(res.body).error.code).toBe('image_unavailable');
      expect((await listThings(auth, debate)).map((t) => t.name)).not.toContain(name);
    }
  });

  it('rejects an image URL that is not https, or a source without an image', async () => {
    const auth = await asNewUser();
    const debate = await startDebate(auth);
    await addWithImage(auth, debate, {
      name: unique('Trifle'),
      imageUrl: 'http://images.example/cake.png',
    }).expect(400);
    await addWithImage(auth, debate, {
      name: unique('Trifle'),
      sourceUrl: 'https://example.com/recipes/trifle',
    }).expect(400);
  });
});

describe('removing things', () => {
  it('lets whoever added a thing remove it, with its picture and votes', async () => {
    const auth = await asNewUser();
    const other = await asNewUser();
    const debate = await startDebate(auth);
    const res = await request(app)
      .post(`/debates/${debate.slug}/things`)
      .set('Authorization', auth)
      .send({ name: unique('Trifle'), lean: 'definitely_a', imageUrl: TEST_IMAGE_URL })
      .expect(201);
    const thing = ThingSchema.parse(res.body);
    await vote(other, thing.id, 'definitely_b');
    const imagePath = new URL(thing.imageUrl ?? '').pathname.replace('/api', '');

    await request(app).delete(`/things/${thing.id}`).set('Authorization', auth).expect(204);

    await request(app).get(`/things/${thing.id}`).expect(404);
    await request(app).get(imagePath).expect(404);
    expect((await stats(auth, debate)).totals).toMatchObject({ things: 0, votes: 0 });
  });

  it('refuses anyone else', async () => {
    const auth = await asNewUser();
    const debate = await startDebate(auth);
    const thing = await addThing(auth, debate, unique('Trifle'), 'definitely_a');

    const res = await request(app)
      .delete(`/things/${thing.id}`)
      .set('Authorization', await asNewUser())
      .expect(403);
    expect(ApiErrorSchema.parse(res.body).error.code).toBe('forbidden');
    await request(app).delete(`/things/${thing.id}`).expect(401);
    await request(app).get(`/things/${thing.id}`).expect(200);
  });

  it('returns 404 for a missing thing', async () => {
    await request(app)
      .delete('/things/2147483000')
      .set('Authorization', await asNewUser())
      .expect(404);
  });
});
