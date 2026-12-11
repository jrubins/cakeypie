import { z } from 'zod';

// Debates ("Cake vs Pie") are comparisons anyone can start. Each holds things to vote on
// ("Cheesecake"), and each user has at most one vote per thing: a step on a five-step slider
// from definitely the first side (a) to definitely the second (b).

/** The debate every site starts with. */
export const ORIGINAL_DEBATE = { sideA: 'Cake', sideB: 'Pie' } as const;

/** Which side of its debate a vote is on: the first side (a) or the second (b). */
export const SideSchema = z.enum(['a', 'b']);
export type Side = z.infer<typeof SideSchema>;

/**
 * Where a vote stands on the slider between the two sides, from the first side to the second.
 * "Mostly" still counts for its side; "undecided" counts for neither.
 */
export const LEANS = ['definitely_a', 'mostly_a', 'undecided', 'mostly_b', 'definitely_b'] as const;
export const LeanSchema = z.enum(LEANS);
export type Lean = z.infer<typeof LeanSchema>;

/** The side a lean counts for, if any. */
export function leanSide(lean: Lean): Side | null {
  if (lean === 'undecided') return null;
  return lean.endsWith('_a') ? 'a' : 'b';
}

/** How a lean reads, given the debate's sides: "Definitely Cake", "Can't decide". */
export function leanLabel(lean: Lean, sideA: string, sideB: string): string {
  if (lean === 'undecided') return "Can't decide";
  const side = leanSide(lean) === 'a' ? sideA : sideB;
  return `${lean.startsWith('definitely') ? 'Definitely' : 'Mostly'} ${side}`;
}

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

/** One voter's reason, with who gave it. */
export const ReasonSchema = z.object({
  lean: LeanSchema,
  reason: z.string(),
  /** Who gave it (their name, or email without one); null if the site doesn't know. */
  author: z.string().nullable(),
  /** When it was last given or changed. */
  updatedAt: z.iso.datetime(),
});
export type Reason = z.infer<typeof ReasonSchema>;

/** A thing with everyone's tally and the signed-in user's own vote (never anyone else's). */
export const ThingSchema = z.object({
  id: z.number().int(),
  debateId: z.number().int(),
  name: z.string(),
  createdAt: z.iso.datetime(),
  /** Votes counting for each side ("definitely" or "mostly" it). */
  aVotes: z.number().int().nonnegative(),
  bVotes: z.number().int().nonnegative(),
  /** Votes at each step of the slider, "undecided" included. */
  leanVotes: z.record(LeanSchema, z.number().int().nonnegative()),
  /** The side the signed-in user's vote counts for (null if they can't decide, or haven't voted). */
  myVote: SideSchema.nullable(),
  /** Where the signed-in user's vote stands, if they voted. */
  myLean: LeanSchema.nullable(),
  /** The reason the signed-in user gave for their vote, if they gave one. */
  myReason: z.string().nullable(),
  /** How many votes come with a reason (GET /things/:id/reasons lists them). */
  reasonCount: z.number().int().nonnegative(),
  /**
   * A few of its reasons to show with it in lists (the newest for each side), with who gave
   * them. GET /things/:id/reasons lists them all.
   */
  topReasons: ReasonSchema.array(),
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

/** The longest reason a voter can give. */
export const MAX_REASON_LENGTH = 280;

const voteReason = z
  .string()
  .trim()
  .max(MAX_REASON_LENGTH, `Keep it under ${MAX_REASON_LENGTH} characters`)
  .describe(
    'Optional: why, in a sentence or two. Shown to everyone with the vote and the name of ' +
      'whoever gave it. Leave it out (or empty) for no reason.',
  );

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
    lean: LeanSchema.optional().describe(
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
    reason: voteReason.optional(),
  })
  .refine((t) => t.sourceUrl === undefined || t.imageUrl !== undefined, {
    message: 'A source is the credit for an image: give an imageUrl too',
    path: ['sourceUrl'],
  })
  .refine((t) => t.reason === undefined || t.lean !== undefined, {
    message: 'A reason explains a vote: give a lean too',
    path: ['reason'],
  });
export type CreateThing = z.infer<typeof CreateThingSchema>;

/**
 * The web app's add form: a name, and the side the adder is sure it is (always given there:
 * the form has a button per side).
 */
export const AddThingWithVoteSchema = z.object({ name: thingName, side: SideSchema });
export type AddThingWithVote = z.infer<typeof AddThingWithVoteSchema>;

/**
 * PUT /things/:id/vote: cast or change the signed-in user's vote. It replaces the whole vote,
 * so a vote sent without a reason has none.
 */
export const CastVoteSchema = z.object({ lean: LeanSchema, reason: voteReason.optional() });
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
