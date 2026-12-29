import { access } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import type { NextFunction, Request, Response } from 'express';
import { createApp } from './app.ts';
import { config } from './config.ts';

const app = await createApp();
const onRender = process.env.RENDER === 'true';

if (onRender) {
  // Keep the SPA and its same-origin API under a single HTTPS origin.
  const web = fileURLToPath(new URL('../../web/dist/', import.meta.url));
  const index = fileURLToPath(new URL('../../web/dist/index.html', import.meta.url));
  await access(index);
  app.set('trust proxy', 1);
  app.useStaticAssets(web, {
    index: false,
    redirect: false,
    // Files in assets/ have a hash in their name, so a changed file is always a new file.
    setHeaders: (res, file) => {
      if (/[\\/]assets[\\/]/.test(file)) res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    },
  });
  app.use((req: Request, res: Response, next: NextFunction) => {
    if (!['GET', 'HEAD'].includes(req.method) || /^\/(api|assets)(\/|$)/i.test(req.path) ||
        /\.[^/]+$/.test(req.path) || !req.accepts('html')) return next();
    res.set('Cache-Control', 'no-cache');
    res.sendFile(index);
  });
}

// Cổng do Render cung cấp hoặc cổng cấu hình local.
const port = Number(process.env.PORT || config.port);

// Render cần lắng nghe trên tất cả network interfaces.
const host = onRender ? '0.0.0.0' : '127.0.0.1';

// Chỉ khởi động server một lần.
await app.listen(port, host);

// Xác định URL của môi trường hiện tại.
const baseUrl = process.env.RENDER_EXTERNAL_URL || `http://localhost:${port}`;

// Hiển thị thông tin khởi động.
console.log(`Server listening on ${host}:${port}`);
console.log(`Environment: ${config.isProduction ? 'Production' : 'Development'}`);
console.log(`Website: ${baseUrl}`);
console.log(`API: ${baseUrl}/api/v1`);

// Chỉ hiển thị Swagger trong môi trường Development.
if (!config.isProduction) {
  console.log(`Docs: ${baseUrl}/api/docs`);
}
