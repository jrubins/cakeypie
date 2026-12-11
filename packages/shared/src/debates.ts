import { z } from 'zod';

// Debates ("Cake vs Pie") are comparisons anyone can start. Each holds things to vote on
// ("Cheesecake"), and each user has at most one vote per thing: side a or side b.

/** The debate every site starts with. */
export const ORIGINAL_DEBATE = { sideA: 'Cake', sideB: 'Pie' } as const;

/** Which side of its debate a vote is on: the first side (a) or the second (b). */
export const SideSchema = z.enum(['a', 'b']);
export type Side = z.infer<typeof SideSchema>;

const sideName = (label: string) =>
  z
    .string()
    .trim()
    .min(1, `${label} is required`)
    .max(40, `Keep ${label.toLowerCase()} under 40 characters`);

export const DebateSchema = z.object({
  id: z.number().int(),
  slug: z.string(),
  sideA: z.string(),
  sideB: z.string(),
  createdAt: z.iso.datetime(),
  /** How many things are up for debate, and how many votes they have between them. */
  thingCount: z.number().int().nonnegative(),
  voteCount: z.number().int().nonnegative(),
});
export type Debate = z.infer<typeof DebateSchema>;

/** POST /debates: start a debate (or find the one already between those sides). */
export const CreateDebateSchema = z
  .object({ sideA: sideName('First side'), sideB: sideName('Second side') })
  .refine((d) => normalizeName(d.sideA) !== normalizeName(d.sideB), {
    message: 'Pick two different sides',
    path: ['sideB'],
  });
export type CreateDebate = z.infer<typeof CreateDebateSchema>;

export const DebateSlugParamsSchema = z.object({
  slug: z.string().regex(/^[\p{Ll}\p{Lo}\p{N}-]{1,200}$/u, 'Not a debate'),
});

/** A thing with everyone's tally and the signed-in user's own vote (never anyone else's). */
export const ThingSchema = z.object({
  id: z.number().int(),
  debateId: z.number().int(),
  name: z.string(),
  createdAt: z.iso.datetime(),
  aVotes: z.number().int().nonnegative(),
  bVotes: z.number().int().nonnegative(),
  myVote: SideSchema.nullable(),
  /** The thing's picture (the site's own copy), if it has one. Its name is the caption. */
  imageUrl: z.string().nullable(),
  /** The page the picture came from, credited under it. */
  sourceUrl: z.string().nullable(),
});
export type Thing = z.infer<typeof ThingSchema>;

/** The image types a thing's picture can be. */
export const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'] as const;
/** The largest picture accepted, in bytes (10 MB). */
export const MAX_IMAGE_BYTES = 10 * 1024 * 1024;

const webUrl = (protocol: RegExp, message: string) =>
  z.url({ protocol, error: message }).max(2048, 'Keep URLs under 2048 characters');

/**
 * POST /debates/:slug/things: add a thing (or find the one already called that), with the
 * adder's vote if they give a side.
 */
const thingName = z
  .string()
  .trim()
  .min(1, 'Name is required')
  .max(80, 'Keep it under 80 characters')
  .describe('What to vote on. Also the caption and alt text of its image.');

export const CreateThingSchema = z
  .object({
    name: thingName,
    side: SideSchema.optional().describe(
      "The adder's vote. Leave it out to add the thing without voting.",
    ),
    imageUrl: webUrl(/^https$/, 'Use an https:// image URL')
      .optional()
      .describe(
        'An https URL of a JPEG, PNG, WebP or GIF image (up to 10 MB). The site downloads ' +
          'and keeps its own copy.',
      ),
    sourceUrl: webUrl(/^https?$/, 'Use an http:// or https:// URL')
      .optional()
      .describe('The page the image came from, shown as a credit link under it.'),
  })
  .refine((t) => t.sourceUrl === undefined || t.imageUrl !== undefined, {
    message: 'A source is the credit for an image: give an imageUrl too',
    path: ['sourceUrl'],
  });
export type CreateThing = z.infer<typeof CreateThingSchema>;

/** The web app's add form: a name, and the side the adder votes for (always given there). */
export const AddThingWithVoteSchema = z.object({ name: thingName, side: SideSchema });
export type AddThingWithVote = z.infer<typeof AddThingWithVoteSchema>;

/** PUT /things/:id/vote: cast or change the signed-in user's vote. */
export const CastVoteSchema = z.object({ side: SideSchema });
export type CastVote = z.infer<typeof CastVoteSchema>;

export const ThingIdParamsSchema = z.object({
  id: z.coerce.number().int().positive(),
});

/** A thing's tally, as the stats show it. */
export const TallySchema = z.object({
  id: z.number().int(),
  name: z.string(),
  aVotes: z.number().int().nonnegative(),
  bVotes: z.number().int().nonnegative(),
});
export type Tally = z.infer<typeof TallySchema>;

/** GET /debates/:slug/stats: how everyone has voted in one debate. */
export const StatsSchema = z.object({
  totals: z.object({
    things: z.number().int().nonnegative(),
    votes: z.number().int().nonnegative(),
    aVotes: z.number().int().nonnegative(),
    bVotes: z.number().int().nonnegative(),
  }),
  /** The things with the most votes, most first. */
  mostVoted: TallySchema.array(),
  /** The thing leaning furthest to each side, and the closest call. */
  mostA: TallySchema.nullable(),
  mostB: TallySchema.nullable(),
  mostDivisive: TallySchema.nullable(),
});
export type Stats = z.infer<typeof StatsSchema>;

/** Text as compared for sameness: trimmed, single spaces, lower case. */
export function normalizeName(name: string): string {
  return name.trim().replace(/\s+/g, ' ').toLowerCase();
}

/**
 * The URL name of a debate: "Cake", "Pie" → "cake-vs-pie". Letters in any script are kept;
 * two debates can share one ("C++ vs Java", "C vs Java"), so the API adds a suffix then.
 */
export function debateSlug(sideA: string, sideB: string): string {
  const part = (side: string) =>
    normalizeName(side)
      .normalize('NFKD')
      .replace(/\p{M}/gu, '')
      .replace(/[^\p{L}\p{N}]+/gu, '-')
      .replace(/^-+|-+$/g, '') || 'x';
  return `${part(sideA)}-vs-${part(sideB)}`;
}
