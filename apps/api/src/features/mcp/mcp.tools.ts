import {
  CastVoteSchema,
  CreateDebateSchema,
  CreateThingSchema,
  DebateSchema,
  DebateSlugParamsSchema,
  ReasonSchema,
  StatsSchema,
  ThingIdParamsSchema,
  ThingSchema,
} from '@app/shared';
import { McpServer } from '@modelcontextprotocol/server';
import { z } from 'zod';
import type { DebatesService } from '../debates/debates.service.ts';

export interface McpServices {
  debates: DebatesService;
}

/** The MCP server's version, sent to clients when they connect. */
export const MCP_VERSION = '2.0.0';

const SIDES =
  'Sides go by letter: "a" is the debate\'s first side (sideA), "b" its second (sideB). A ' +
  'vote is a lean, a step on a slider between them: definitely_a, mostly_a, undecided ' +
  "(can't decide), mostly_b or definitely_b. aVotes and bVotes count the votes for each " +
  'side ("mostly" included, "undecided" in neither); leanVotes counts each step.';

/**
 * The tools an MCP client (e.g. Claude) can call, all acting as `userId`. A fresh server is
 * built per request (stateless Streamable HTTP), so the user is fixed for its lifetime.
 * Tool inputs reuse the shared Zod schemas, exactly like the REST API.
 */
export function createMcpServer(services: McpServices, userId: string): McpServer {
  // Bump the version whenever a tool or its inputs change: clients that keep a copy of the
  // tool list (Claude, for one) compare it when they connect.
  // 2.0.0: add_thing takes a picture, and votes are a lean with a reason.
  const server = new McpServer({ name: 'cakeypie', version: MCP_VERSION });
  const { debates } = services;
  const result = <T extends object>(output: T) => ({
    content: [{ type: 'text' as const, text: JSON.stringify(output) }],
    structuredContent: output,
  });

  server.registerTool(
    'list_debates',
    {
      title: 'List debates',
      description:
        'List the debates (comparisons such as "Cake vs Pie") people vote in, newest first. ' +
        'Other tools name a debate by its slug.',
      outputSchema: z.object({ debates: DebateSchema.array() }),
      annotations: { readOnlyHint: true },
    },
    async () => result({ debates: await debates.listDebates() }),
  );

  server.registerTool(
    'start_debate',
    {
      title: 'Start a debate',
      description:
        'Start a new comparison between two sides, such as "Hot dog" vs "Sandwich". If one ' +
        'between the same sides already exists, it is returned instead.',
      inputSchema: CreateDebateSchema,
      outputSchema: DebateSchema,
    },
    async (input) => result(await debates.createDebate(userId, input)),
  );

  server.registerTool(
    'list_things',
    {
      title: 'List things in a debate',
      description:
        "List a debate's things (newest first), each with its vote counts, the signed-in " +
        "user's own vote (myLean) and reason, how many votes came with a reason, and its " +
        'image URL and image source page if it has a picture. Things nobody has voted on yet ' +
        `are included. ${SIDES}`,
      inputSchema: DebateSlugParamsSchema,
      outputSchema: z.object({ things: ThingSchema.array() }),
      annotations: { readOnlyHint: true },
    },
    async ({ slug }) => result({ things: await debates.listThings(userId, slug) }),
  );

  server.registerTool(
    'add_thing',
    {
      title: 'Add a thing',
      description:
        'Add something to a debate for people to vote on, optionally with a picture. With ' +
        "a lean, the signed-in user's vote is recorded too (with a reason, if given); " +
        'without one, it starts with no votes. If the debate already has a thing with that name (ignoring case), the vote ' +
        'goes to it, unless an imageUrl is given: then it is an error, so the picture is ' +
        'never silently dropped. The image (https; JPEG, PNG, WebP or GIF; up to 10 MB) is ' +
        "downloaded and the site keeps its own copy; if it can't be downloaded, nothing is " +
        `added. Give sourceUrl (the page the image came from) to credit it. ${SIDES}`,
      inputSchema: CreateThingSchema.safeExtend(DebateSlugParamsSchema.shape),
      outputSchema: ThingSchema,
    },
    async ({ slug, ...input }) => result(await debates.createThing(userId, slug, input)),
  );

  server.registerTool(
    'remove_thing',
    {
      title: 'Remove a thing',
      description:
        'Remove a thing (by id) with its picture and all its votes, e.g. to take down a bad ' +
        'image. Only the user who added it can remove it.',
      inputSchema: ThingIdParamsSchema,
      outputSchema: z.object({ removed: z.number().int() }),
      annotations: { destructiveHint: true, idempotentHint: false },
    },
    async ({ id }) => {
      await debates.removeThing(userId, id);
      return result({ removed: id });
    },
  );

  server.registerTool(
    'vote',
    {
      title: 'Vote',
      description:
        "Cast or change the signed-in user's vote on a thing, by id, optionally with a reason " +
        'saying why. This replaces their whole vote: a vote without a reason clears any ' +
        `reason they gave before. ${SIDES}`,
      inputSchema: ThingIdParamsSchema.extend(CastVoteSchema.shape),
      outputSchema: ThingSchema,
      annotations: { idempotentHint: true },
    },
    async ({ id, lean, reason }) => result(await debates.vote(userId, id, lean, reason)),
  );

  server.registerTool(
    'list_reasons',
    {
      title: 'List reasons',
      description:
        'The reasons voters gave for their votes on a thing (by id), newest first, each with ' +
        `its lean. Never says who gave them. ${SIDES}`,
      inputSchema: ThingIdParamsSchema,
      outputSchema: z.object({ reasons: ReasonSchema.array() }),
      annotations: { readOnlyHint: true },
    },
    async ({ id }) => result({ reasons: await debates.listReasons(userId, id) }),
  );

  server.registerTool(
    'withdraw_vote',
    {
      title: 'Withdraw vote',
      description: "Remove the signed-in user's vote on a thing, by id.",
      inputSchema: ThingIdParamsSchema,
      outputSchema: ThingSchema,
      annotations: { idempotentHint: true },
    },
    async ({ id }) => result(await debates.unvote(userId, id)),
  );

  server.registerTool(
    'get_stats',
    {
      title: 'Get debate stats',
      description:
        'How everyone has voted in a debate: totals, the most-voted things, the thing ' +
        `leaning furthest to each side, and the most divisive. ${SIDES}`,
      inputSchema: DebateSlugParamsSchema,
      outputSchema: StatsSchema,
      annotations: { readOnlyHint: true },
    },
    async ({ slug }) => result(await debates.stats(slug)),
  );

  return server;
}
