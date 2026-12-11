import express, { Router } from 'express';
import { notFound } from '../../lib/http-error.ts';

/**
 * GET /images/<name>: development and tests only, where images are kept on disk instead of
 * Vercel Blob. Public, like the debates they belong to. Names are random and never reused.
 */
export function imagesRouter(dir: string): Router {
  const router = Router();
  router.use(express.static(dir, { immutable: true, maxAge: '1y', index: false }));
  router.use(() => {
    throw notFound('No such image');
  });
  return router;
}
