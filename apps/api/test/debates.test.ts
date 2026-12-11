import {
  ApiErrorSchema,
  DebateSchema,
  StatsSchema,
  ThingSchema,
  type Debate,
  type Side,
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

async function addThing(auth: string, debate: Debate, name: string, side: Side): Promise<Thing> {
  const res = await request(app)
    .post(`/debates/${debate.slug}/things`)
    .set('Authorization', auth)
    .send({ name, side })
    .expect(201);
  return ThingSchema.parse(res.body);
}

async function vote(auth: string, id: number, side: Side): Promise<Thing> {
  const res = await request(app)
    .put(`/things/${id}/vote`)
    .set('Authorization', auth)
    .send({ side })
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
    const thing = await addThing(auth, debate, unique('Cheesecake'), 'a');
    await vote(await asNewUser(), thing.id, 'b');
    await addThing(auth, debate, unique('Quiche'), 'b');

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
    const thing = await addThing(auth, debate, unique('Trifle'), 'a');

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
    });
    const one = await request(app).get(`/things/${thing.id}`).expect(200);
    expect(ThingSchema.parse(one.body).myVote).toBeNull();
    await request(app).get(`/debates/${debate.slug}/stats`).expect(200);
  });

  it('requires sign-in to change anything', async () => {
    const auth = await asNewUser();
    const debate = await startDebate(auth);
    const thing = await addThing(auth, debate, unique('Trifle'), 'a');

    await request(app)
      .post('/debates')
      .send({ sideA: side('Cake'), sideB: 'Pie' })
      .expect(401);
    await request(app)
      .post(`/debates/${debate.slug}/things`)
      .send({ name: unique('Tart'), side: 'b' })
      .expect(401);
    await request(app).put(`/things/${thing.id}/vote`).send({ side: 'b' }).expect(401);
    await request(app).delete(`/things/${thing.id}/vote`).expect(401);
  });
});

describe('things API', () => {
  it("adds a thing with the adder's vote, trimming its name", async () => {
    const auth = await asNewUser();
    const debate = await startDebate(auth);
    const name = unique('Cheesecake');

    const thing = await addThing(auth, debate, `  ${name} `, 'a');

    expect(thing).toMatchObject({ debateId: debate.id, name, aVotes: 1, bVotes: 0, myVote: 'a' });
    expect(await listThings(auth, debate)).toContainEqual(thing);
  });

  it('keeps things in their own debate', async () => {
    const auth = await asNewUser();
    const debate = await startDebate(auth);
    const other = await startDebate(auth);
    const thing = await addThing(auth, debate, unique('Tart'), 'a');

    expect((await listThings(auth, other)).map((t) => t.id)).not.toContain(thing.id);
  });

  it('shows things to everyone, with their own vote only', async () => {
    const adder = await asNewUser();
    const debate = await startDebate(adder);
    const thing = await addThing(adder, debate, unique('Quiche'), 'b');

    const seen = (await listThings(await asNewUser(), debate)).find((t) => t.id === thing.id);

    expect(seen).toMatchObject({ bVotes: 1, myVote: null });
  });

  it("doesn't duplicate a thing added again under another spelling", async () => {
    const auth = await asNewUser();
    const debate = await startDebate(auth);
    const name = unique('Jaffa Cake');
    const thing = await addThing(auth, debate, name, 'a');

    const again = await addThing(await asNewUser(), debate, `  ${name.toUpperCase()}`, 'b');

    expect(again).toMatchObject({ id: thing.id, name, aVotes: 1, bVotes: 1, myVote: 'b' });
  });

  it('lists newest things first', async () => {
    const auth = await asNewUser();
    const debate = await startDebate(auth);
    const older = await addThing(auth, debate, unique('Older'), 'a');
    const newer = await addThing(auth, debate, unique('Newer'), 'a');

    const ids = (await listThings(auth, debate)).map((t) => t.id);
    expect(ids.indexOf(newer.id)).toBeLessThan(ids.indexOf(older.id));
  });

  it('counts one vote per user, which they can change and withdraw', async () => {
    const adder = await asNewUser();
    const voter = await asNewUser();
    const debate = await startDebate(adder);
    const thing = await addThing(adder, debate, unique('Moon pie'), 'b');

    expect(await vote(voter, thing.id, 'a')).toMatchObject({ aVotes: 1, bVotes: 1, myVote: 'a' });
    // Voting again replaces the vote rather than adding one.
    expect(await vote(voter, thing.id, 'a')).toMatchObject({ aVotes: 1, bVotes: 1 });
    expect(await vote(voter, thing.id, 'b')).toMatchObject({ aVotes: 0, bVotes: 2, myVote: 'b' });

    const res = await request(app)
      .delete(`/things/${thing.id}/vote`)
      .set('Authorization', voter)
      .expect(200);
    expect(ThingSchema.parse(res.body)).toMatchObject({ aVotes: 0, bVotes: 1, myVote: null });
  });

  it('gets one thing', async () => {
    const auth = await asNewUser();
    const thing = await addThing(auth, await startDebate(auth), unique('Pop-Tart'), 'b');

    const res = await request(app).get(`/things/${thing.id}`).set('Authorization', auth);

    expect(ThingSchema.parse(res.body)).toEqual(thing);
  });

  it('returns 404 for a missing thing', async () => {
    const auth = await asNewUser();
    const res = await request(app)
      .put('/things/2147483647/vote')
      .set('Authorization', auth)
      .send({ side: 'a' })
      .expect(404);
    expect(ApiErrorSchema.parse(res.body).error.code).toBe('not_found');
    await request(app).get('/things/2147483647').set('Authorization', auth).expect(404);
  });

  it('rejects an invalid thing or vote', async () => {
    const auth = await asNewUser();
    const debate = await startDebate(auth);
    const thing = await addThing(auth, debate, unique('Tart'), 'a');

    for (const body of [
      { name: '', side: 'a' },
      { name: unique('Pasty'), side: 'c' },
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
      .send({ side: 'cake' })
      .expect(400);
  });
});

describe('stats API', () => {
  it("sums up everyone's votes in one debate", async () => {
    const auth = await asNewUser();
    const debate = await startDebate(auth);
    const cheesecake = await addThing(auth, debate, unique('Cheesecake'), 'a');
    const quiche = await addThing(auth, debate, unique('Quiche'), 'b');
    const jaffa = await addThing(auth, debate, unique('Jaffa'), 'a');
    for (const jaffaSide of ['b', 'b', 'a'] as const) {
      const voter = await asNewUser();
      await vote(voter, cheesecake.id, 'a');
      await vote(voter, quiche.id, 'b');
      await vote(voter, jaffa.id, jaffaSide);
    }
    // Another debate's votes don't count.
    await addThing(auth, await startDebate(auth), unique('Elsewhere'), 'a');

    const result = await stats(auth, debate);

    const tally = (thing: Thing, aVotes: number, bVotes: number) => ({
      id: thing.id,
      name: thing.name,
      aVotes,
      bVotes,
    });
    expect(result).toEqual({
      totals: { things: 3, votes: 12, aVotes: 6, bVotes: 6 },
      mostVoted: [tally(cheesecake, 4, 0), tally(quiche, 0, 4), tally(jaffa, 2, 2)],
      mostA: tally(cheesecake, 4, 0),
      mostB: tally(quiche, 0, 4),
      mostDivisive: tally(jaffa, 2, 2),
    });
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
      side: 'a',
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
    expect(ThingSchema.array().parse(things.body)).toContainEqual({ ...thing, myVote: null });
  });

  it("refuses a picture for a name that's taken, leaving that thing as it was", async () => {
    const auth = await asNewUser();
    const debate = await startDebate(auth);
    const name = unique('Trifle');
    const existing = await addThing(auth, debate, name, 'b');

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
      const res = await addWithImage(auth, debate, { name, side: 'a', imageUrl }).expect(422);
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
      .send({ name: unique('Trifle'), side: 'a', imageUrl: TEST_IMAGE_URL })
      .expect(201);
    const thing = ThingSchema.parse(res.body);
    await vote(other, thing.id, 'b');
    const imagePath = new URL(thing.imageUrl ?? '').pathname.replace('/api', '');

    await request(app).delete(`/things/${thing.id}`).set('Authorization', auth).expect(204);

    await request(app).get(`/things/${thing.id}`).expect(404);
    await request(app).get(imagePath).expect(404);
    expect((await stats(auth, debate)).totals).toMatchObject({ things: 0, votes: 0 });
  });

  it('refuses anyone else', async () => {
    const auth = await asNewUser();
    const debate = await startDebate(auth);
    const thing = await addThing(auth, debate, unique('Trifle'), 'a');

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
