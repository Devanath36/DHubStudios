import 'dotenv/config';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';

export function createApiApp(): express.Express {
  const app = express();
  app.set('trust proxy', 1);

  // Normalize Netlify Function rewrite paths so /api/* routes match in both Express and Netlify Functions
  app.use((req: Request, _res: Response, next: NextFunction) => {
    if (req.url.startsWith('/.netlify/functions/api')) {
      const rest = req.url.slice('/.netlify/functions/api'.length);
      if (rest.startsWith('/api/') || rest === '/api' || rest.startsWith('/api?')) {
        req.url = rest;
      } else {
        req.url = `/api${rest.startsWith('/') ? rest : `/${rest}`}`;
      }
    } else if (
      !req.url.startsWith('/api/') &&
      req.url !== '/api' &&
      (req.url === '/health' || req.url.startsWith('/health?'))
    ) {
      req.url = `/api${req.url}`;
    }
    next();
  });

  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      mode: 'personal',
    });
  });

  // Return JSON 404 for unknown /api/* routes instead of falling through to SPA HTML
  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  return app;
}
