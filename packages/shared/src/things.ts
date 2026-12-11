import { z } from 'zod';

// Cake or pie? Things are shared by every user; each user has at most one vote per thing.

export const VerdictSchema = z.enum(['cake', 'pie']);
export type Verdict = z.infer<typeof VerdictSchema>;

/** A thing with everyone's tally and the signed-in user's own vote (never anyone else's). */
export const ThingSchema = z.object({
  id: z.number().int(),
  name: z.string(),
  createdAt: z.iso.datetime(),
  cakeVotes: z.number().int().nonnegative(),
  pieVotes: z.number().int().nonnegative(),
  myVote: VerdictSchema.nullable(),
});
export type Thing = z.infer<typeof ThingSchema>;

/** POST /things: add a thing (or find the one already called that) and vote on it. */
export const CreateThingSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(80, 'Keep it under 80 characters'),
  verdict: VerdictSchema,
});
export type CreateThing = z.infer<typeof CreateThingSchema>;

/** PUT /things/:id/vote: cast or change the signed-in user's vote. */
export const CastVoteSchema = z.object({ verdict: VerdictSchema });
export type CastVote = z.infer<typeof CastVoteSchema>;

export const ThingIdParamsSchema = z.object({
  id: z.coerce.number().int().positive(),
});

/** A thing's tally, as the stats show it. */
export const TallySchema = z.object({
  id: z.number().int(),
  name: z.string(),
  cakeVotes: z.number().int().nonnegative(),
  pieVotes: z.number().int().nonnegative(),
});
export type Tally = z.infer<typeof TallySchema>;

/** GET /stats: how everyone has voted. */
export const StatsSchema = z.object({
  totals: z.object({
    things: z.number().int().nonnegative(),
    votes: z.number().int().nonnegative(),
    cakeVotes: z.number().int().nonnegative(),
    pieVotes: z.number().int().nonnegative(),
  }),
  /** The things with the most votes, most first. */
  mostVoted: TallySchema.array(),
  /** The most cake-leaning thing, the most pie-leaning one, and the closest call. */
  cakiest: TallySchema.nullable(),
  pieiest: TallySchema.nullable(),
  mostDivisive: TallySchema.nullable(),
});
export type Stats = z.infer<typeof StatsSchema>;

/** The normalised form of a name: two names with the same key are the same thing. */
export function thingKey(name: string): string {
  return name.trim().replace(/\s+/g, ' ').toLowerCase();
}
