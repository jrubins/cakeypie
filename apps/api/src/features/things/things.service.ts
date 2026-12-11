import * as Sentry from '@sentry/node';
import type { Db } from '@app/db';
import { thingKey, type CreateThing, type Stats, type Thing, type Verdict } from '@app/shared';
import { notFound } from '../../lib/http-error.ts';
import { rankings } from './rankings.ts';

/** How many things the list returns (newest first). */
const LIST_LIMIT = 200;
/** How many of the most-voted things the stats consider for their highlights. */
const STATS_CANDIDATES = 500;

/**
 * Cake or pie. Things are shared by every user; votes are per user. Every method takes the
 * acting user's ID: it decides which vote is "mine", and votes are only ever written as that
 * user. No method reveals how another individual user voted, only totals.
 */
export function createThingsService(db: Db) {
  const Thing = db.orm.public.Thing;
  const Vote = db.orm.public.Vote;

  /** Things with their tallies and `userId`'s own vote. */
  const withTallies = (userId: string) =>
    Thing.include('votes', (votes) =>
      votes.combine({
        cake: votes.where({ verdict: 'cake' }).count(),
        pie: votes.where({ verdict: 'pie' }).count(),
        mine: votes.where({ userId }).select('verdict').limit(1),
      }),
    );

  async function get(userId: string, id: number): Promise<Thing> {
    const row = await withTallies(userId).where({ id }).first();
    if (!row) throw notFound(`Thing ${id} not found`);
    return {
      id: row.id,
      name: row.name,
      createdAt: row.createdAt.toISOString(),
      cakeVotes: row.votes.cake,
      pieVotes: row.votes.pie,
      myVote: row.votes.mine[0]?.verdict ?? null,
    };
  }

  async function vote(userId: string, thingId: number, verdict: Verdict): Promise<void> {
    await Vote.upsert({
      create: { thingId, userId, verdict },
      update: { verdict },
      conflictOn: { thingId, userId },
    });
    Sentry.metrics.count('votes.cast', 1, { attributes: { verdict } });
  }

  return {
    get,

    /** Newest first; id breaks ties between things added in the same millisecond. */
    async list(userId: string): Promise<Thing[]> {
      const rows = await withTallies(userId)
        .orderBy([(t) => t.createdAt.desc(), (t) => t.id.desc()])
        .limit(LIST_LIMIT)
        .all();
      return rows.map((row) => ({
        id: row.id,
        name: row.name,
        createdAt: row.createdAt.toISOString(),
        cakeVotes: row.votes.cake,
        pieVotes: row.votes.pie,
        myVote: row.votes.mine[0]?.verdict ?? null,
      }));
    },

    /**
     * Adds a thing and records the user's vote on it. A thing already called that (ignoring
     * case and spacing) isn't duplicated: the vote goes to the existing one.
     */
    async create(userId: string, input: CreateThing): Promise<Thing> {
      const thing = await Thing.upsert({
        create: { name: input.name, key: thingKey(input.name), createdById: userId },
        update: {},
        conflictOn: { key: thingKey(input.name) },
      });
      await vote(userId, thing.id, input.verdict);
      return get(userId, thing.id);
    },

    /** Casts or changes the user's vote. */
    async vote(userId: string, thingId: number, verdict: Verdict): Promise<Thing> {
      if (!(await Thing.where({ id: thingId }).first())) {
        throw notFound(`Thing ${thingId} not found`);
      }
      await vote(userId, thingId, verdict);
      return get(userId, thingId);
    },

    /** Withdraws the user's vote, if they had one. */
    async unvote(userId: string, thingId: number): Promise<Thing> {
      await Vote.where({ thingId, userId }).delete();
      return get(userId, thingId);
    },

    /** Everyone's votes, summed up. */
    async stats(): Promise<Stats> {
      const [counts, things, candidates] = await Promise.all([
        Vote.groupBy('verdict').aggregate((a) => ({ votes: a.count() })),
        Thing.aggregate((a) => ({ things: a.count() })),
        Thing.include('votes', (votes) =>
          votes.combine({
            cake: votes.where({ verdict: 'cake' }).count(),
            pie: votes.where({ verdict: 'pie' }).count(),
          }),
        )
          .orderBy([(t) => t.votes.count().desc(), (t) => t.id.asc()])
          .limit(STATS_CANDIDATES)
          .all(),
      ]);
      const votesFor = (verdict: Verdict) =>
        counts.find((group) => group.verdict === verdict)?.votes ?? 0;
      const cakeVotes = votesFor('cake');
      const pieVotes = votesFor('pie');
      return {
        totals: { things: things.things, votes: cakeVotes + pieVotes, cakeVotes, pieVotes },
        ...rankings(
          candidates.map((t) => ({
            id: t.id,
            name: t.name,
            cakeVotes: t.votes.cake,
            pieVotes: t.votes.pie,
          })),
        ),
      };
    },
  };
}

export type ThingsService = ReturnType<typeof createThingsService>;
