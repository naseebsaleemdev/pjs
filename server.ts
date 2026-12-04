import path from 'node:path';
import express, { type Request, type Response } from 'express';
import { createServer as createViteServer } from 'vite';
import { handleAdminRequest } from './api/index.ts';

const PORT = Number(process.env.PORT) || 3000;

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '25mb' }));

  app.get('/api/location', (req: Request, res: Response) => {
    void handleAdminRequest(req, res);
  });

  app.all('/api/inventory', (req: Request, res: Response) => {
    void handleAdminRequest(req, res);
  });

  app.all('/api/inventory/*', (req: Request, res: Response) => {
    void handleAdminRequest(req, res);
  });

  app.use('/api/admin', (req: Request, res: Response) => {
    void handleAdminRequest(req, res);
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Pjs Venture server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
