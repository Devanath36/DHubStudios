import 'dotenv/config';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import type { Request, Response } from 'express';
import { createApiApp } from './server/createApiApp.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = createApiApp();
  const httpServer = http.createServer(app);

  if (process.env.NODE_ENV !== 'production') {
    const allowedDevHosts = ['.run.app', 'localhost', '127.0.0.1'];
    if (process.env.APP_URL) {
      try {
        const appHost = new URL(process.env.APP_URL).hostname;
        if (appHost && !allowedDevHosts.includes(appHost)) {
          allowedDevHosts.push(appHost);
        }
      } catch {
        // Ignore malformed APP_URL
      }
    }

    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: {
          server: httpServer,
        },
        allowedHosts: allowedDevHosts,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  httpServer.listen(port, '0.0.0.0', () => {
    console.log(`DevTrack server listening on port ${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start DevTrack server:', err);
  process.exit(1);
});
