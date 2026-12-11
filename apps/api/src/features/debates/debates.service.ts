import * as Sentry from '@sentry/node';
import type { Db } from '@app/db';
import {
  ORIGINAL_DEBATE,
  debateSlug,
  leanSide,
  normalizeName,
  type CreateDebate,
  type CreateThing,
  type Debate,
  type Lean,
  type Reason,
  type Side,
  type Stats,
  type Thing,
} from '@app/shared';
import { HttpError, notFound } from '../../lib/http-error.ts';
import type { ImageDownloader } from '../images/image-download.ts';
import type { ImageStore } from '../images/image-store.ts';
import type { ProfilesService } from '../profiles/profiles.service.ts';
import { rankings } from './rankings.ts';
import { pickTopReasons } from './top-reasons.ts';

/** Fetching pictures from URLs and keeping the site's own copies. */
export interface ThingImages {
  download: ImageDownloader;
  store: ImageStore;
}

/** How many debates and things the lists return. */
const DEBATES_LIMIT = 100;
const THINGS_LIMIT = 200;
/** How many of a thing's reasons are listed (the newest). */
const REASONS_LIMIT = 100;
/** How many reasons a list of things considers for the few it shows with each (the newest). */
const TOP_REASON_CANDIDATES = 2000;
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
  imageUrl: string | null;
  sourceUrl: string | null;
  votes: {
    a: number;
    b: number;
    definitelyA: number;
    definitelyB: number;
    undecided: number;
    reasons: number;
    mine: VoteRow[];
  };
};

/** How a vote is stored: the side it counts for (none if undecided), and whether it's sure. */
type VoteRow = { side: Side | null; sure: boolean; reason: string | null };

const toLean = ({ side, sure }: { side: Side | null; sure: boolean }): Lean =>
  side === null ? 'undecided' : `${sure ? 'definitely' : 'mostly'}_${side}`;

const fromLean = (lean: Lean) => ({ side: leanSide(lean), sure: !lean.startsWith('mostly') });

const toThing = (row: ThingRow, topReasons: Reason[] = []): Thing => {
  const { votes } = row;
  const mine = votes.mine[0];
  return {
    id: row.id,
    debateId: row.debateId,
    name: row.name,
    createdAt: row.createdAt.toISOString(),
    aVotes: votes.a,
    bVotes: votes.b,
    leanVotes: {
      definitely_a: votes.definitelyA,
      mostly_a: votes.a - votes.definitelyA,
      undecided: votes.undecided,
      mostly_b: votes.b - votes.definitelyB,
      definitely_b: votes.definitelyB,
    },
    myVote: mine?.side ?? null,
    myLean: mine ? toLean(mine) : null,
    myReason: mine?.reason ?? null,
    reasonCount: votes.reasons,
    topReasons,
    imageUrl: row.imageUrl,
    sourceUrl: row.sourceUrl,
  };
};

const nameTaken = (name: string) =>
  new HttpError(
    409,
    'conflict',
    `This debate already has "${name}". Pick another name, or vote on that one (no image).`,
  );

/**
 * Debates, the things in them, and votes. Debates and things are shared by every user; votes
 * are per user. Methods that touch votes take the acting user's ID: it decides which vote is
 * "mine" (null for an anonymous reader, who has none), and votes are only ever written as
 * that user. Nothing reveals how another individual user voted: only totals, and the reasons
 * voters gave, never with who gave them.
 */
export function createDebatesService(db: Db, images: ThingImages, profiles: ProfilesService) {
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
        definitelyA: votes.where({ side: 'a', sure: true }).count(),
        definitelyB: votes.where({ side: 'b', sure: true }).count(),
        undecided: votes.where((v) => v.side.isNull()).count(),
        reasons: votes.where((v) => v.reason.isNotNull()).count(),
        // An anonymous reader matches no vote (user IDs are never empty).
        mine: votes
          .where({ userId: userId ?? '' })
          .select('side', 'sure', 'reason')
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
    const [thing] = await withTopReasons(userId, [row]);
    if (!thing) throw notFound(`Thing ${id} not found`);
    return thing;
  }

  /** Votes' reasons as readers see them: with who gave them (see `names`). */
  async function toReasons(
    userId: string | null,
    rows: {
      userId: string;
      side: Side | null;
      sure: boolean;
      reason: string | null;
      updatedAt: Date;
    }[],
  ): Promise<Reason[]> {
    const names = await profiles.names(
      rows.map((row) => row.userId),
      userId !== null,
    );
    return rows.flatMap((row) =>
      row.reason === null
        ? []
        : [
            {
              lean: toLean(row),
              reason: row.reason,
              author: names.get(row.userId) ?? null,
              updatedAt: row.updatedAt.toISOString(),
            },
          ],
    );
  }

  /** Things, each with the few reasons shown with it in lists (`pickTopReasons`). */
  async function withTopReasons(userId: string | null, rows: ThingRow[]): Promise<Thing[]> {
    const ids = rows.filter((row) => row.votes.reasons > 0).map((row) => row.id);
    if (ids.length === 0) return rows.map((row) => toThing(row));
    const candidates = await Vote.where((v) => v.thingId.in(ids))
      .where((v) => v.reason.isNotNull())
      .select('thingId', 'userId', 'side', 'sure', 'reason', 'updatedAt')
      .orderBy([(v) => v.updatedAt.desc(), (v) => v.id.desc()])
      .limit(TOP_REASON_CANDIDATES)
      .all();
    const picked = ids.flatMap((id) =>
      pickTopReasons(
        candidates
          .filter((vote) => vote.thingId === id)
          .map((vote) => ({ ...vote, lean: toLean(vote) })),
      ),
    );
    // Every candidate has a reason, so these line up with `picked`.
    const reasons = await toReasons(userId, picked);
    return rows.map((row) =>
      toThing(
        row,
        reasons.filter((_, i) => picked[i]?.thingId === row.id),
      ),
    );
  }

  /** Casts or replaces the user's vote; an empty reason is no reason. */
  async function vote(userId: string, thingId: number, lean: Lean, reason?: string) {
    const fields = { ...fromLean(lean), reason: reason || null };
    await Vote.upsert({
      create: { thingId, userId, ...fields },
      update: fields,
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
      return withTopReasons(userId, rows);
    },

    getThing,

    /**
     * Adds a thing to a debate, with the user's vote on it if they give a side. A thing already
     * called that (ignoring case and spacing) isn't duplicated: the vote goes to the existing
     * one. With an image, the name must be new (the image would otherwise be lost), and the
     * image must download: the thing is only created once the site has its own copy.
     */
    async createThing(userId: string, slug: string, input: CreateThing): Promise<Thing> {
      const debate = await findDebate(slug);
      const key = normalizeName(input.name);
      const conflictOn = { debateId: debate.id, key };
      const fields = { debateId: debate.id, name: input.name, key, createdById: userId };

      let thing;
      if (input.imageUrl) {
        if (await Thing.where(conflictOn).first()) throw nameTaken(input.name);
        const imageUrl = await images.store.save(await images.download(input.imageUrl));
        try {
          thing = await Thing.upsert({
            create: { ...fields, imageUrl, sourceUrl: input.sourceUrl ?? null },
            update: {},
            conflictOn,
          });
        } catch (error) {
          await images.store.remove(imageUrl);
          throw error;
        }
        // Someone added the same name while the image downloaded: theirs stands.
        if (thing.imageUrl !== imageUrl) {
          await images.store.remove(imageUrl);
          throw nameTaken(input.name);
        }
        Sentry.metrics.count('images.saved', 1);
      } else {
        thing = await Thing.upsert({ create: fields, update: {}, conflictOn });
      }
      if (input.lean) await vote(userId, thing.id, input.lean, input.reason);
      return getThing(userId, thing.id);
    },

    /**
     * Removes a thing, its votes and its picture. Only the person who added it may: anyone
     * else is refused (403), since everyone can see the thing exists.
     */
    async removeThing(userId: string, thingId: number): Promise<void> {
      const removed = await Thing.where({ id: thingId, createdById: userId }).delete();
      if (!removed) {
        if (await Thing.where({ id: thingId }).first()) {
          throw new HttpError(403, 'forbidden', 'Only the person who added a thing can remove it');
        }
        throw notFound(`Thing ${thingId} not found`);
      }
      if (removed.imageUrl) {
        try {
          await images.store.remove(removed.imageUrl);
        } catch (error) {
          // The thing is gone either way; an orphaned file is only wasted space.
          Sentry.captureException(error);
        }
      }
    },

    /** Casts or changes the user's vote, replacing any reason they gave before. */
    async vote(userId: string, thingId: number, lean: Lean, reason?: string): Promise<Thing> {
      if (!(await Thing.where({ id: thingId }).first())) {
        throw notFound(`Thing ${thingId} not found`);
      }
      await vote(userId, thingId, lean, reason);
      return getThing(userId, thingId);
    },

    /**
     * The reasons voters gave for a thing, newest first, each with who gave it: their name,
     * or their email for a signed-in reader (`userId`), and null if there's nothing to show.
     */
    async listReasons(userId: string | null, thingId: number): Promise<Reason[]> {
      if (!(await Thing.where({ id: thingId }).first())) {
        throw notFound(`Thing ${thingId} not found`);
      }
      const rows = await Vote.where({ thingId })
        .where((v) => v.reason.isNotNull())
        .select('userId', 'side', 'sure', 'reason', 'updatedAt')
        .orderBy([(v) => v.updatedAt.desc(), (v) => v.id.desc()])
        .limit(REASONS_LIMIT)
        .all();
      return toReasons(userId, rows);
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
      return {
        totals: {
          things: things.count,
          // Undecided votes count here, but for neither side.
          votes: sides.reduce((sum, group) => sum + group.count, 0),
          aVotes: votesFor('a'),
          bVotes: votesFor('b'),
        },
        ...rankings(tallies),
      };
    },
  };
}

export type DebatesService = ReturnType<typeof createDebatesService>;
