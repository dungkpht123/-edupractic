import { Body, Controller, Get, HttpCode, Post, Req, Res, UseGuards } from '@nestjs/common';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import type { CookieOptions, Request, Response } from 'express';
import type { Session } from '@edupractic/contract';
import { fail } from '../../common/errors.ts';
import { t } from '../../common/i18n.ts';
import { config } from '../../config.ts';
import { Public, SignedIn } from './access.ts';
import { ChangePasswordDto, LoginDto } from './auth.dto.ts';
import { AuthService, type OpenSession } from './auth.service.ts';

const COOKIE = 'edupractic_refresh';
const cookie: CookieOptions = { httpOnly: true, sameSite: 'strict', secure: config.isProduction, path: '/api/v1/auth' };

/** These routes rely on a cookie that the browser adds by itself, so requests started by other sites are refused. */
function refuseOtherSites(request: Request) {
  const site = request.header('sec-fetch-site');
  if (site && site !== 'same-origin') fail(403, 'FORBIDDEN', t('Bạn không có quyền thực hiện thao tác này.'));
}

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  // Counted by address. A whole school may share one, so the limit is generous; each account has its own lock.
  @Public() @UseGuards(ThrottlerGuard) @Throttle({ default: { limit: 60, ttl: 60_000 } })
  @Post('login') @HttpCode(200)
  async login(@Body() dto: LoginDto, @Res({ passthrough: true }) response: Response): Promise<Session> {
    return this.start(await this.auth.login(dto), response);
  }

  @Public() @Post('refresh') @HttpCode(200)
  async refresh(@Req() request: Request, @Res({ passthrough: true }) response: Response): Promise<Session> {
    refuseOtherSites(request);
    return this.start(await this.auth.refresh(request.cookies[COOKIE]), response);
  }

  @Public() @Post('logout')
  async logout(@Req() request: Request, @Res({ passthrough: true }) response: Response) {
    refuseOtherSites(request);
    await this.auth.logout(request.cookies[COOKIE]);
    response.clearCookie(COOKIE, cookie);
  }

  @SignedIn() @Get('me')
  me() {
    return this.auth.me();
  }

  @SignedIn() @Post('change-password')
  changePassword(@Body() dto: ChangePasswordDto) {
    return this.auth.changePassword(dto);
  }

  private start({ session, refreshToken, expiresAt }: OpenSession, response: Response): Session {
    // The cookie ends with the one-day session, so a refresh cannot keep someone signed in forever.
    response.cookie(COOKIE, refreshToken, { ...cookie, maxAge: Math.max(0, expiresAt.getTime() - Date.now()) });
    return session;
  }
}
