import express from 'express';
import next from 'next';
import { createApiApp } from './backend/index.mjs';

const dev = process.env.NODE_ENV !== 'production';
const hostname = '0.0.0.0';
const port = Number(process.env.PORT) || 3000;

const app = next({ dev, hostname, port });
const handle = app.getRequestHandler();

app
  .prepare()
  .then(() => {
    const server = express();
    server.set('trust proxy', 1);

    // Mount rebuilt Express backend API at /api/v1 (zero changes to src/)
    server.use('/api/v1', createApiApp());

    // Hand all other requests directly to Next.js App Router
    server.use((req, res) => {
      return handle(req, res);
    });

    server.listen(port, hostname, () => {
      console.log(`> Arkanin full-stack ready on http://${hostname}:${port} (dev=${dev})`);
    });
  })
  .catch((err) => {
    console.error('Failed to start Arkanin server:', err);
    process.exit(1);
  });
