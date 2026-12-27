import cors from 'cors';
import type { RequestHandler } from 'express';

export function portalCorsOnly(portalUrl: string): RequestHandler[] {
  // ! CORS headers only stop a browser reading the response, so a foreign origin is refused too.
  const refuseOthers: RequestHandler = (request, response, next) => {
    const { origin } = request.headers;
    if (origin && origin !== portalUrl) {
      response.status(403).json({ error: 'This origin is not allowed' });
      return;
    }
    next();
  };
  return [refuseOthers, cors({ origin: portalUrl, credentials: true })];
}
