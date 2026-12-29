import 'reflect-metadata';
import { type CallHandler, type ExecutionContext, type NestInterceptor } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import cookieParser from 'cookie-parser';
import type { NextFunction, Request, Response } from 'express';
import helmet from 'helmet';
import { tap } from 'rxjs';
import { AppModule } from './app.module.ts';
import { runInContext } from './common/context.ts';
import { validation } from './common/dto.ts';
import { ErrorFilter } from './common/errors.ts';
import { config } from './config.ts';

/** Actions that return nothing answer 204, so the client does not look for a body. */
const noContent: NestInterceptor = {
  intercept: (execution: ExecutionContext, next: CallHandler) =>
    next.handle().pipe(tap((result: unknown) => {
      if (result === undefined) execution.switchToHttp().getResponse<Response>().status(204);
    })),
};

const journalBody = /^\/api\/v1\/(?:enrollments\/[^/]+\/journal|journal\/[^/]+)$/;

export async function createApp(): Promise<NestExpressApplication> {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, { logger: ['error', 'warn'], bodyParser: false });
  // Behind a web server on the same machine, the caller's address is in X-Forwarded-For.
  app.set('trust proxy', 'loopback');
  app.disable('x-powered-by');
  app.use((request: Request, _: Response, next: NextFunction) => {
    const lang = request.headers['accept-language']?.startsWith('en') ? 'en' : 'vi';
    runInContext({ lang, ip: request.ip ?? null, user: null, role: null }, next);
  });
  app.use(helmet({ contentSecurityPolicy: config.isProduction ? undefined : false }));
  app.use(cookieParser());
  // A journal entry carries its pictures. Every other body stays small.
  app.useBodyParser('json', { limit: '2mb', type: ({ url = '', headers }) => journalBody.test(url) && !!headers['content-type']?.startsWith('application/json') });
  app.useBodyParser('json', { limit: '500kb' });
  app.setGlobalPrefix('api/v1');
  app.useGlobalPipes(validation());
  app.useGlobalFilters(new ErrorFilter());
  app.useGlobalInterceptors(noContent);
  app.enableShutdownHooks();
  if (!config.isProduction) {
    const document = new DocumentBuilder().setTitle('EduPractic API').setVersion('1.0').addBearerAuth().build();
    SwaggerModule.setup('api/docs', app, () => SwaggerModule.createDocument(app, document));
  }
  return app;
}
