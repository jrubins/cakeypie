import { Router } from 'express';
import {
  CastVoteSchema,
  CreateDebateSchema,
  CreateThingSchema,
  DebateSlugParamsSchema,
  ThingIdParamsSchema,
} from '@app/shared';
import { currentUserId, optionalUserId } from '../../auth/middleware.ts';
import { validate } from '../../lib/validate.ts';
import type { DebatesService } from './debates.service.ts';

/** /debates: debates, the things in them, and their stats. Reading is public. */
export function debatesRouter(debates: DebatesService): Router {
  const router = Router();

  router.get('/', async (req, res) => {
    res.json(await debates.listDebates());
  });

  router.post('/', async (req, res) => {
    const input = validate(CreateDebateSchema, req.body);
    res.status(201).json(await debates.createDebate(currentUserId(req), input));
  });

  router.get('/:slug', async (req, res) => {
    const { slug } = validate(DebateSlugParamsSchema, req.params);
    res.json(await debates.getDebate(slug));
  });

  router.get('/:slug/things', async (req, res) => {
    const { slug } = validate(DebateSlugParamsSchema, req.params);
    res.json(await debates.listThings(optionalUserId(req), slug));
  });

  router.post('/:slug/things', async (req, res) => {
    const { slug } = validate(DebateSlugParamsSchema, req.params);
    const input = validate(CreateThingSchema, req.body);
    res.status(201).json(await debates.createThing(currentUserId(req), slug, input));
  });

  router.get('/:slug/stats', async (req, res) => {
    const { slug } = validate(DebateSlugParamsSchema, req.params);
    res.json(await debates.stats(slug));
  });

  return router;
}

/**
 * /things: one thing, the signed-in user's vote on it, the reasons voters gave, and removing
 * it (only whoever added it). Reading is public.
 */
export function thingsRouter(debates: DebatesService): Router {
  const router = Router();

  router.get('/:id', async (req, res) => {
    const { id } = validate(ThingIdParamsSchema, req.params);
    res.json(await debates.getThing(optionalUserId(req), id));
  });

  router.delete('/:id', async (req, res) => {
    const { id } = validate(ThingIdParamsSchema, req.params);
    await debates.removeThing(currentUserId(req), id);
    res.status(204).end();
  });

  router.put('/:id/vote', async (req, res) => {
    const { id } = validate(ThingIdParamsSchema, req.params);
    const { lean, reason } = validate(CastVoteSchema, req.body);
    res.json(await debates.vote(currentUserId(req), id, lean, reason));
  });

  router.get('/:id/reasons', async (req, res) => {
    const { id } = validate(ThingIdParamsSchema, req.params);
    res.json(await debates.listReasons(optionalUserId(req), id));
  });

  router.delete('/:id/vote', async (req, res) => {
    const { id } = validate(ThingIdParamsSchema, req.params);
    res.json(await debates.unvote(currentUserId(req), id));
  });

  return router;
}
