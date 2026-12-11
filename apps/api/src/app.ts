import * as Sentry from '@sentry/node';
import { waitUntil } from '@vercel/functions';
import cors from 'cors';
import express, { type Express } from 'express';
import { resolve } from 'node:path';
import helmet from 'helmet';
import { pinoHttp } from 'pino-http';
import type { Logger } from 'pino';
import type { Db } from '@app/db';
import { optionalUser, requireUser } from './auth/middleware.ts';
import { createTokenVerifier, type TokenVerifier } from './auth/tokens.ts';
import { createWebSessions } from './auth/web-sessions.ts';
import { createWorkosSessions, type WorkosSessions } from './auth/workos-sessions.ts';
import type { Config } from './config.ts';
import { devAuthRouter } from './features/auth/dev-auth.routes.ts';
import { sessionRouter } from './features/auth/session.routes.ts';
import { healthRouter } from './features/health/health.routes.ts';
import { createHealthService } from './features/health/health.service.ts';
import { createDebatesService } from './features/debates/debates.service.ts';
import { createProfilesService } from './features/profiles/profiles.service.ts';
import { debatesRouter, thingsRouter } from './features/debates/debates.routes.ts';
import { createImageDownloader, fetchOnce } from './features/images/image-download.ts';
import { fixtureFetch } from './features/images/image-fixtures.ts';
import { shrinkImage } from './features/images/image-resize.ts';
import { createBlobImageStore, createDiskImageStore } from './features/images/image-store.ts';
import { imagesRouter } from './features/images/images.routes.ts';
import { mcpHandlers, mcpMetadataRouter } from './features/mcp/mcp.routes.ts';
import { errorHandler, notFoundHandler } from './middleware/error-handler.ts';

export interface AppDeps {
  config: Config;
  db: Db;
  logger: Logger;
  /** Defaults to one built from config; tests may pass their own. */
  verifier?: TokenVerifier;
  /** WorkOS web sign-in. Defaults to one built from config (when configured); tests pass a fake. */
  workos?: WorkosSessions;
}

/**
 * Builds the Express app from its dependencies. This is the composition root: the only place
 * that creates services from the database and mounts their routers. No side effects, so tests
 * can create one freely.
 *
 * Every route requires a signed-in user except the public ones mounted before `requireUser`
 * (debates and things are readable by anyone).
 */
export function createApp({
  config,
  db,
  logger,
  verifier: injected,
  workos: injectedWorkos,
}: AppDeps): Express {
  const app = express();
  const verifier =
    injected ??
    createTokenVerifier({
      workosClientId: config.WORKOS_CLIENT_ID,
      authkitDomain: config.AUTHKIT_DOMAIN,
      mcpResourceUrl: config.MCP_RESOURCE_URL,
      testSecret: config.AUTH_TEST_SECRET,
    });
  const workos =
    injectedWorkos ??
    (config.WORKOS_API_KEY && config.WORKOS_CLIENT_ID && config.WORKOS_COOKIE_PASSWORD
      ? createWorkosSessions({
          apiKey: config.WORKOS_API_KEY,
          clientId: config.WORKOS_CLIENT_ID,
          cookiePassword: config.WORKOS_COOKIE_PASSWORD,
          redirectUri: `${config.WEB_URL}/api/auth/callback`,
          returnTo: config.WEB_URL,
        })
      : undefined);
  const webSessions = createWebSessions({
    verifier,
    workos,
    devSignIn: Boolean(config.AUTH_TEST_SECRET),
    secure: config.WEB_URL.startsWith('https://'),
  });
  // The web app's own origin, plus any configured for cross-origin API clients.
  const trustedOrigins = [...new Set([new URL(config.WEB_URL).origin, ...config.CORS_ORIGINS])];
  // Things' pictures: downloaded, shrunk (see image-resize.ts), then kept in Vercel Blob in
  // production and in a folder served at /images otherwise.
  const imagesDir = resolve(config.IMAGES_DIR);
  const download = createImageDownloader(
    config.IMAGE_FIXTURES ? fixtureFetch(fetchOnce) : fetchOnce,
  );
  const images = {
    download: async (url: string) => shrinkImage(await download(url)),
    store: config.BLOB_READ_WRITE_TOKEN
      ? createBlobImageStore(config.BLOB_READ_WRITE_TOKEN)
      : createDiskImageStore(imagesDir, `${config.WEB_URL}/api/images`),
  };
  const profiles = createProfilesService(db);
  const services = { debates: createDebatesService(db, images, profiles) };

  app.disable('x-powered-by');
  app.set('trust proxy', true);
  app.use(helmet());
  app.use(cors({ origin: config.CORS_ORIGINS }));
  app.use(express.json({ limit: '100kb' }));
  app.use(pinoHttp({ logger }));

  // On Vercel, keep the function alive until Sentry has sent this request's events.
  if (config.VERCEL && config.SENTRY_DSN) {
    app.use((req, res, next) => {
      res.on('finish', () => waitUntil(Sentry.flush(2000)));
      next();
    });
  }

  // --- Public ------------------------------------------------------------------------------
  app.use('/health', healthRouter(createHealthService(db, config.VERCEL_GIT_COMMIT_SHA ?? 'dev')));
  if (config.AUTHKIT_DOMAIN) {
    app.use(mcpMetadataRouter(config.MCP_RESOURCE_URL, config.AUTHKIT_DOMAIN));
  }
  if (!config.BLOB_READ_WRITE_TOKEN) app.use('/images', imagesRouter(imagesDir));
  app.use(
    '/auth',
    sessionRouter({
      webSessions,
      workos,
      profiles,
      webUrl: config.WEB_URL,
      trustedOrigins,
    }),
  );
  if (config.AUTH_TEST_SECRET) {
    app.use('/auth', devAuthRouter(config.AUTH_TEST_SECRET, webSessions));
  }

  // --- MCP (its own OAuth bearer auth) --------------------------------------------------
  app.post(
    '/mcp',
    ...mcpHandlers({
      verifier,
      services,
      allowedUserIds: config.ALLOWED_USER_IDS,
      resourceUrl: config.MCP_RESOURCE_URL,
    }),
  );
  // Stateless server: no server-initiated stream (GET) or session to end (DELETE).
  app.all('/mcp', (req, res) => {
    res
      .set('Allow', 'POST')
      .status(405)
      .json({
        error: { code: 'method_not_allowed', message: 'Use POST for MCP requests' },
      });
  });

  const authOptions = {
    verifier,
    webSessions,
    allowedUserIds: config.ALLOWED_USER_IDS,
    trustedOrigins,
  };

  // --- Anyone may read; changing data needs a signed-in user (currentUserId) ---------------
  app.use('/debates', optionalUser(authOptions), debatesRouter(services.debates));
  app.use('/things', optionalUser(authOptions), thingsRouter(services.debates));

  // --- Everything below requires a signed-in user -----------------------------------------
  app.use(requireUser(authOptions));

  app.use(notFoundHandler);
  // Reports 5xx errors to Sentry (no-op while Sentry is disabled), then our JSON error handler.
  Sentry.setupExpressErrorHandler(app);
  app.use(errorHandler);

  return app;
}
