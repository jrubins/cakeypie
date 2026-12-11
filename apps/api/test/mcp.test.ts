import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import { ApiErrorSchema, DebateSchema, ReasonSchema, StatsSchema, ThingSchema } from '@app/shared';
import express from 'express';
import { pino } from 'pino';
import { pinoHttp } from 'pino-http';
import request from 'supertest';
import { z } from 'zod';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { mcpMetadataRouter } from '../src/features/mcp/mcp.routes.ts';
import { MCP_VERSION } from '../src/features/mcp/mcp.tools.ts';
import { errorHandler } from '../src/middleware/error-handler.ts';
import { bearer, createTestApp, TEST_IMAGE_URL, unique, uniqueUserId } from './helpers.ts';

const AUTHKIT = 'https://example.authkit.app';
const { app, db } = createTestApp({ AUTHKIT_DOMAIN: AUTHKIT });
let server: Server;
let mcpUrl: URL;

beforeAll(async () => {
  server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  mcpUrl = new URL(`http://127.0.0.1:${(server.address() as AddressInfo).port}/mcp`);
});

afterAll(async () => {
  await new Promise((resolve) => server.close(resolve));
  await db.close();
});

/** An MCP client signed in as `userId`, like Claude after the OAuth flow. */
async function connect(userId: string): Promise<Client> {
  const client = new Client({ name: 'test-client', version: '1.0.0' });
  const transport = new StreamableHTTPClientTransport(mcpUrl, {
    requestInit: { headers: { Authorization: await bearer(userId) } },
  });
  await client.connect(transport);
  return client;
}

describe('MCP endpoint', () => {
  it('lists the tools', async () => {
    const client = await connect(uniqueUserId());
    const { tools } = await client.listTools();
    expect(tools.map((tool) => tool.name)).toEqual(
      expect.arrayContaining([
        'list_debates',
        'start_debate',
        'list_things',
        'add_thing',
        'vote',
        'withdraw_vote',
        'get_stats',
        'remove_thing',
        'list_reasons',
      ]),
    );
    // Clients that keep a copy of the tool list compare this to notice the tools changed.
    expect(client.getServerVersion()).toMatchObject({ name: 'cakeypie', version: MCP_VERSION });
    await client.close();
  });

  it('starts a debate, adds, votes and reads stats as the signed-in user', async () => {
    const alice = await connect(uniqueUserId());
    const bob = await connect(uniqueUserId());

    const started = await alice.callTool({
      name: 'start_debate',
      arguments: { sideA: unique('Hot dog').slice(0, 40), sideB: 'Sandwich' },
    });
    const { slug } = DebateSchema.parse(started.structuredContent);
    const name = unique('Footlong');

    const added = await alice.callTool({
      name: 'add_thing',
      arguments: { slug, name, lean: 'definitely_a' },
    });
    const thing = ThingSchema.parse(added.structuredContent);
    expect(thing).toMatchObject({ name, aVotes: 1, myVote: 'a' });

    const reason = unique('It has bread');
    const voted = await bob.callTool({
      name: 'vote',
      arguments: { id: thing.id, lean: 'mostly_b', reason },
    });
    expect(ThingSchema.parse(voted.structuredContent)).toMatchObject({
      aVotes: 1,
      bVotes: 1,
      myVote: 'b',
      myLean: 'mostly_b',
      myReason: reason,
    });
    const reasons = await alice.callTool({ name: 'list_reasons', arguments: { id: thing.id } });
    expect(
      z.object({ reasons: ReasonSchema.array() }).parse(reasons.structuredContent).reasons,
    ).toEqual([expect.objectContaining({ lean: 'mostly_b', reason })]);

    // Each user sees everyone's tally but only their own vote.
    const ThingList = z.object({ things: ThingSchema.array() });
    const aliceList = await alice.callTool({ name: 'list_things', arguments: { slug } });
    expect(ThingList.parse(aliceList.structuredContent).things).toEqual([
      {
        ...thing,
        bVotes: 1,
        leanVotes: { ...thing.leanVotes, mostly_b: 1 },
        reasonCount: 1,
        topReasons: [expect.objectContaining({ lean: 'mostly_b', reason })],
      },
    ]);

    const withdrawn = await bob.callTool({ name: 'withdraw_vote', arguments: { id: thing.id } });
    expect(ThingSchema.parse(withdrawn.structuredContent).myVote).toBeNull();

    const stats = await alice.callTool({ name: 'get_stats', arguments: { slug } });
    expect(StatsSchema.parse(stats.structuredContent).totals).toEqual({
      things: 1,
      votes: 1,
      aVotes: 1,
      bVotes: 0,
    });

    const debates = await bob.callTool({ name: 'list_debates', arguments: {} });
    expect(
      z
        .object({ debates: DebateSchema.array() })
        .parse(debates.structuredContent)
        .debates.map((d) => d.slug),
    ).toContain(slug);

    await alice.close();
    await bob.close();
  });

  it('adds a picture without voting, lists it, and lets only its adder remove it', async () => {
    const alice = await connect(uniqueUserId());
    const bob = await connect(uniqueUserId());
    const started = await alice.callTool({
      name: 'start_debate',
      arguments: { sideA: unique('Cake').slice(0, 40), sideB: 'Pie' },
    });
    const { slug } = DebateSchema.parse(started.structuredContent);
    const name = unique('Battenberg');
    const sourceUrl = 'https://example.com/battenberg';

    const added = await alice.callTool({
      name: 'add_thing',
      arguments: { slug, name, imageUrl: TEST_IMAGE_URL, sourceUrl },
    });
    const thing = ThingSchema.parse(added.structuredContent);
    expect(thing).toMatchObject({ name, aVotes: 0, bVotes: 0, myVote: null, sourceUrl });
    expect(thing.imageUrl).toMatch(/\/api\/images\/[\w-]+\.webp$/);

    const listed = await bob.callTool({ name: 'list_things', arguments: { slug } });
    expect(
      z.object({ things: ThingSchema.array() }).parse(listed.structuredContent).things,
    ).toContainEqual(thing);

    const refused = await bob.callTool({ name: 'remove_thing', arguments: { id: thing.id } });
    expect(refused.isError).toBe(true);
    const removed = await alice.callTool({ name: 'remove_thing', arguments: { id: thing.id } });
    expect(removed.structuredContent).toEqual({ removed: thing.id });
    const after = await bob.callTool({ name: 'list_things', arguments: { slug } });
    expect(
      z
        .object({ things: ThingSchema.array() })
        .parse(after.structuredContent)
        .things.map((t) => t.id),
    ).not.toContain(thing.id);

    await alice.close();
    await bob.close();
  });

  it("reports a picture that can't be downloaded, or a credit without one", async () => {
    const client = await connect(uniqueUserId());
    for (const extra of [
      { imageUrl: 'https://images.example/page.html' },
      { sourceUrl: 'https://example.com/battenberg' },
    ]) {
      const result = await client.callTool({
        name: 'add_thing',
        arguments: { slug: 'cake-vs-pie', name: unique('Battenberg'), ...extra },
      });
      expect(result.isError).toBe(true);
    }
    await client.close();
  });

  it('reports invalid tool input as an error result', async () => {
    const client = await connect(uniqueUserId());
    const result = await client.callTool({
      name: 'add_thing',
      arguments: { slug: 'cake-vs-pie', name: '', lean: 'definitely_a' },
    });
    expect(result.isError).toBe(true);
    await client.close();
  });
});

describe('MCP authorization', () => {
  it('challenges unauthenticated requests with the resource metadata URL', async () => {
    const res = await request(app).post('/mcp').send({}).expect(401);
    expect(res.headers['www-authenticate']).toContain(
      'resource_metadata="http://localhost:3000/.well-known/oauth-protected-resource/mcp"',
    );
  });

  it('publishes protected resource metadata naming AuthKit', async () => {
    const res = await request(app).get('/.well-known/oauth-protected-resource/mcp').expect(200);
    expect(res.body).toMatchObject({
      resource: 'http://localhost:3000/mcp',
      authorization_servers: [AUTHKIT],
    });
  });

  it('only accepts POST', async () => {
    await request(app).get('/mcp').expect(405);
  });
});

describe('authorization server metadata (for older MCP clients)', () => {
  const upstream = {
    issuer: AUTHKIT,
    authorization_endpoint: `${AUTHKIT}/oauth2/authorize`,
    token_endpoint: `${AUTHKIT}/oauth2/token`,
  };

  function appWith(fetchMetadata: (url: string) => Promise<Response>) {
    const metadataApp = express();
    metadataApp.use(pinoHttp({ logger: pino({ level: 'silent' }) }));
    metadataApp.use(mcpMetadataRouter('http://localhost:3000/mcp', AUTHKIT, fetchMetadata));
    metadataApp.use(errorHandler);
    return metadataApp;
  }

  it("passes AuthKit's own metadata through, unchanged and cached", async () => {
    const requested: string[] = [];
    const metadataApp = appWith((url) => {
      requested.push(url);
      return Promise.resolve(Response.json(upstream));
    });

    await request(metadataApp).get('/.well-known/oauth-authorization-server').expect(200, upstream);
    await request(metadataApp).get('/.well-known/oauth-authorization-server').expect(200, upstream);

    expect(requested).toEqual([`${AUTHKIT}/.well-known/oauth-authorization-server`]);
  });

  it('reports a 502 when AuthKit is unavailable', async () => {
    const metadataApp = appWith(() => Promise.resolve(new Response('down', { status: 503 })));
    const res = await request(metadataApp)
      .get('/.well-known/oauth-authorization-server')
      .expect(502);
    expect(ApiErrorSchema.parse(res.body).error.code).toBe('bad_gateway');
  });

  it('reports a 502 when AuthKit is unreachable', async () => {
    const metadataApp = appWith(() => Promise.reject(new TypeError('fetch failed')));
    const res = await request(metadataApp)
      .get('/.well-known/oauth-authorization-server')
      .expect(502);
    expect(ApiErrorSchema.parse(res.body).error.code).toBe('bad_gateway');
  });
});
