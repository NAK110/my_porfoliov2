import { ownerSchema } from '@portfolio/contracts';
import { fromNodeHeaders, toNodeHandler } from 'better-auth/node';
import express, { Router, type RequestHandler } from 'express';
import type { Auth } from './auth';

export function authRoutes(auth: Auth) {
  const router = Router();
  router.all('/api/auth/{*any}', toNodeHandler(auth));
  return router;
}

// * Every Owner endpoint is mounted on this router, behind the one check.
export function ownerRouter(auth: Auth, ownerGithubId: string) {
  const router = Router();
  // * Bodies are parsed only once the caller is known to be the Owner.
  router.use(requireOwner(auth, ownerGithubId), express.json());
  router.get('/me', (_request, response) => {
    response.json(response.locals.owner);
  });
  return router;
}

function requireOwner(auth: Auth, ownerGithubId: string): RequestHandler {
  return async (request, response, next) => {
    const session = await auth.api.getSession({
      headers: fromNodeHeaders(request.headers),
    });
    if (!session) {
      response.status(401).json({ error: 'Sign in first' });
      return;
    }
    if (session.user.githubId !== ownerGithubId) {
      response.status(403).json({ error: 'This account is not allowed' });
      return;
    }
    response.locals.owner = ownerSchema.parse(session.user);
    next();
  };
}
