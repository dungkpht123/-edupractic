import { Controller, Get } from '@nestjs/common';
import { PrismaService } from './db/prisma.service.ts';
import { Public } from './modules/auth/access.ts';

@Controller('health')
export class HealthController {
  constructor(private readonly db: PrismaService) {}

  /** Answers only when the database does too. */
  @Public() @Get()
  async check() {
    await this.db.$queryRaw`SELECT 1 AS ok`;
    return { status: 'ok' };
  }
}
