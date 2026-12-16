import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { ThrottlerModule } from '@nestjs/throttler';
import { config } from '../../config.ts';
import { AccessGuard } from './access.ts';
import { AuthController } from './auth.controller.ts';
import { AuthService } from './auth.service.ts';
import { GrantsController } from './grants.controller.ts';
import { GrantsService } from './grants.service.ts';

@Module({
  imports: [
    JwtModule.register({ secret: config.jwtSecret, signOptions: { expiresIn: '15m', algorithm: 'HS256' }, verifyOptions: { algorithms: ['HS256'] } }),
    ThrottlerModule.forRoot([{ limit: 60, ttl: 60_000 }]),
  ],
  controllers: [AuthController, GrantsController],
  providers: [AuthService, GrantsService, { provide: APP_GUARD, useClass: AccessGuard }],
  exports: [AuthService],
})
export class AuthModule {}
