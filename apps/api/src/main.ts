import { createApp } from './app.ts';
import { config } from './config.ts';

const app = await createApp();
// Reached through the web server on the same machine, never directly.
await app.listen(config.port, '127.0.0.1');
console.log(`API: http://localhost:${config.port}/api/v1${config.isProduction ? '' : `, docs: http://localhost:${config.port}/api/docs`}`);
