import { access } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import type { NextFunction, Request, Response } from 'express';
import { createApp } from './app.ts';
import { config } from './config.ts';

const app = await createApp();
const onRender = config.isProduction && process.env.RENDER === 'true';
if (onRender) {
  // Keep the SPA and its same-origin API under a single HTTPS origin.
  const web = fileURLToPath(new URL('../../web/dist/', import.meta.url));
  const index = fileURLToPath(new URL('../../web/dist/index.html', import.meta.url));
  await access(index);
  app.set('trust proxy', 1);
  app.useStaticAssets(web, { index: false, redirect: false });
  app.use((req: Request, res: Response, next: NextFunction) => {
    if (!['GET', 'HEAD'].includes(req.method) || /^\/(api|assets)(\/|$)/i.test(req.path) ||
        /\.[^/]+$/.test(req.path) || !req.accepts('html')) return next();
    res.set('Cache-Control', 'no-cache');
    res.sendFile(index);
  });
}
await app.listen(config.port, onRender ? '0.0.0.0' : '127.0.0.1');
console.log(`API: http://localhost:${config.port}/api/v1${config.isProduction ? '' : `, docs: http://localhost:${config.port}/api/docs`}`);
