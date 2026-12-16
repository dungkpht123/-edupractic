
import { createApp } from './app.ts';
import { config } from './config.ts';

const app = await createApp();

// Cổng do Render cung cấp hoặc cổng cấu hình local.
const port = Number(process.env.PORT || config.port);

// Render cần lắng nghe trên tất cả network interfaces.
const host = process.env.RENDER === 'true'
  ? '0.0.0.0'
  : '127.0.0.1';

// Chỉ khởi động server một lần.
await app.listen(port, host);

// Xác định URL của môi trường hiện tại.
const baseUrl =
  process.env.RENDER_EXTERNAL_URL ||
  `http://localhost:${port}`;

// Hiển thị thông tin khởi động.
console.log(`Server listening on ${host}:${port}`);
console.log(`Environment: ${config.isProduction ? 'Production' : 'Development'}`);
console.log(`Website: ${baseUrl}`);
console.log(`API: ${baseUrl}/api/v1`);

// Chỉ hiển thị Swagger trong môi trường Development.
if (!config.isProduction) {
  console.log(`Docs: ${baseUrl}/api/docs`);
}
