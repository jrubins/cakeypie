import * as Sentry from '@sentry/node';
import type { Db } from '@app/db';
import {
  ORIGINAL_DEBATE,
  debateSlug,
  normalizeName,
  type CreateDebate,
  type CreateThing,
  type Debate,
  type Side,
  type Stats,
  type Thing,
} from '@app/shared';
import { notFound } from '../../lib/http-error.ts';
import { rankings } from './rankings.ts';

/** How many debates and things the lists return. */
const DEBATES_LIMIT = 100;
const THINGS_LIMIT = 200;
/** How many of a debate's most-voted things the stats consider for their highlights. */
const STATS_CANDIDATES = 500;

type DebateRow = {
  id: number;
  slug: string;
  sideA: string;
  sideB: string;
  createdAt: Date;
  things: { votes: number }[];
};

const toDebate = (row: DebateRow): Debate => ({
  id: row.id,
  slug: row.slug,
  sideA: row.sideA,
  sideB: row.sideB,
  createdAt: row.createdAt.toISOString(),
  thingCount: row.things.length,
  voteCount: row.things.reduce((sum, thing) => sum + thing.votes, 0),
});

type ThingRow = {
  id: number;
  debateId: number;
  name: string;
  createdAt: Date;
  votes: { a: number; b: number; mine: { side: Side }[] };
};

const toThing = (row: ThingRow): Thing => ({
  id: row.id,
  debateId: row.debateId,
  name: row.name,
  createdAt: row.createdAt.toISOString(),
  aVotes: row.votes.a,
  bVotes: row.votes.b,
  myVote: row.votes.mine[0]?.side ?? null,
});

/**
 * Debates, the things in them, and votes. Debates and things are shared by every user; votes
 * are per user. Methods that touch votes take the acting user's ID: it decides which vote is
 * "mine" (null for an anonymous reader, who has none), and votes are only ever written as
 * that user. Nothing reveals how another
 * individual user voted, only totals.
 */
export function createDebatesService(db: Db) {
  const { Debate, Thing, Vote } = db.orm.public;

  /** Debates with the vote count of each of their things (summed in toDebate). */
  const debatesWithCounts = () =>
    Debate.include('things', (things) =>
      things.select('id').include('votes', (votes) => votes.count()),
    );

  /** Things with their tallies and `userId`'s own vote (none for an anonymous reader). */
  const thingsWithTallies = (userId: string | null) =>
    Thing.include('votes', (votes) =>
      votes.combine({
        a: votes.where({ side: 'a' }).count(),
        b: votes.where({ side: 'b' }).count(),
        // An anonymous reader matches no vote (user IDs are never empty).
        mine: votes
          .where({ userId: userId ?? '' })
          .select('side')
          .limit(1),
      }),
    );

  // The original debate exists on every site. It is created on first use rather than by a
  // migration, so a fresh database (local, preview or test) always has it too.
  let originalCreated: Promise<unknown> | undefined;
  const ensureOriginal = () => {
    originalCreated ??= Debate.upsert({
      create: {
        ...ORIGINAL_DEBATE,
        slug: debateSlug(ORIGINAL_DEBATE.sideA, ORIGINAL_DEBATE.sideB),
        createdById: 'system',
      },
      update: {},
      conflictOn: { slug: debateSlug(ORIGINAL_DEBATE.sideA, ORIGINAL_DEBATE.sideB) },
    }).catch((error: unknown) => {
      originalCreated = undefined; // try again next time
      throw error;
    });
    return originalCreated;
  };

  async function findDebate(slug: string) {
    await ensureOriginal();
    const debate = await Debate.where({ slug }).first();
    if (!debate) throw notFound(`Debate ${slug} not found`);
    return debate;
  }

  async function getThing(userId: string | null, id: number): Promise<Thing> {
    const row = await thingsWithTallies(userId).where({ id }).first();
    if (!row) throw notFound(`Thing ${id} not found`);
    return toThing(row);
  }

  async function vote(userId: string, thingId: number, side: Side): Promise<void> {
    await Vote.upsert({
      create: { thingId, userId, side },
      update: { side },
      conflictOn: { thingId, userId },
    });
    Sentry.metrics.count('votes.cast', 1);
  }

  return {
    /** The newest debates first, so a new one is always listed (the list is capped). */
    async listDebates(): Promise<Debate[]> {
      await ensureOriginal();
      const rows = await debatesWithCounts()
        .orderBy([(d) => d.createdAt.desc(), (d) => d.id.desc()])
        .limit(DEBATES_LIMIT)
        .all();
      return rows.map(toDebate);
    },

    async getDebate(slug: string): Promise<Debate> {
      await ensureOriginal();
      const row = await debatesWithCounts().where({ slug }).first();
      if (!row) throw notFound(`Debate ${slug} not found`);
      return toDebate(row);
    },

    /**
     * Starts a debate. One already between the same two sides (in either order, ignoring case
     * and spacing) isn't duplicated: that one is returned. Debates whose sides differ but share
     * a URL name ("C++ vs Java", "C vs Java") get a numbered one ("c-vs-java-2").
     */
    async createDebate(userId: string, input: CreateDebate): Promise<Debate> {
      await ensureOriginal();
      const base = debateSlug(input.sideA, input.sideB);
      const same = (row: { sideA: string; sideB: string }, a: string, b: string) =>
        normalizeName(row.sideA) === normalizeName(a) &&
        normalizeName(row.sideB) === normalizeName(b);

      const reversed = await Debate.where({ slug: debateSlug(input.sideB, input.sideA) }).first();
      if (reversed && same(reversed, input.sideB, input.sideA))
        return this.getDebate(reversed.slug);

      for (let n = 1; ; n++) {
        const slug = n === 1 ? base : `${base}-${n}`;
        const row = await Debate.upsert({
          create: { slug, sideA: input.sideA, sideB: input.sideB, createdById: userId },
          update: {},
          conflictOn: { slug },
        });
        if (same(row, input.sideA, input.sideB)) {
          if (row.createdById === userId) Sentry.metrics.count('debates.created', 1);
          return this.getDebate(slug);
        }
      }
    },

    /** A debate's things, newest first; id breaks ties within the same millisecond. */
    async listThings(userId: string | null, slug: string): Promise<Thing[]> {
      const debate = await findDebate(slug);
      const rows = await thingsWithTallies(userId)
        .where({ debateId: debate.id })
        .orderBy([(t) => t.createdAt.desc(), (t) => t.id.desc()])
        .limit(THINGS_LIMIT)
        .all();
      return rows.map(toThing);
    },

    getThing,

    /**
     * Adds a thing to a debate with the user's vote on it. A thing already called that
     * (ignoring case and spacing) isn't duplicated: the vote goes to the existing one.
     */
    async createThing(userId: string, slug: string, input: CreateThing): Promise<Thing> {
      const debate = await findDebate(slug);
      const key = normalizeName(input.name);
      const thing = await Thing.upsert({
        create: { debateId: debate.id, name: input.name, key, createdById: userId },
        update: {},
        conflictOn: { debateId: debate.id, key },
      });
      await vote(userId, thing.id, input.side);
      return getThing(userId, thing.id);
    },

    /** Casts or changes the user's vote. */
    async vote(userId: string, thingId: number, side: Side): Promise<Thing> {
      if (!(await Thing.where({ id: thingId }).first())) {
        throw notFound(`Thing ${thingId} not found`);
      }
      await vote(userId, thingId, side);
      return getThing(userId, thingId);
    },

    /** Withdraws the user's vote, if they had one. */
    async unvote(userId: string, thingId: number): Promise<Thing> {
      await Vote.where({ thingId, userId }).delete();
      return getThing(userId, thingId);
    },

    /** Everyone's votes in one debate, summed up. */
    async stats(slug: string): Promise<Stats> {
      const debate = await findDebate(slug);
      const tallies = (
        await Thing.where({ debateId: debate.id })
          .include('votes', (votes) =>
            votes.combine({
              a: votes.where({ side: 'a' }).count(),
              b: votes.where({ side: 'b' }).count(),
            }),
          )
          .orderBy([(t) => t.votes.count().desc(), (t) => t.id.asc()])
          .limit(STATS_CANDIDATES)
          .all()
      ).map((t) => ({ id: t.id, name: t.name, aVotes: t.votes.a, bVotes: t.votes.b }));
      const [things, sides] = await Promise.all([
        Thing.where({ debateId: debate.id }).aggregate((a) => ({ count: a.count() })),
        Vote.where((v) => v.thing.some((t) => t.debateId.eq(debate.id)))
          .groupBy('side')
          .aggregate((a) => ({ count: a.count() })),
      ]);
      const votesFor = (side: Side) => sides.find((group) => group.side === side)?.count ?? 0;
      const aVotes = votesFor('a');
      const bVotes = votesFor('b');
      return {
        totals: { things: things.count, votes: aVotes + bVotes, aVotes, bVotes },
        ...rankings(tallies),
      };
    },
  };
}

export type DebatesService = ReturnType<typeof createDebatesService>;
