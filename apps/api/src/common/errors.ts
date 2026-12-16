import { type ArgumentsHost, Catch, type ExceptionFilter, HttpException, Logger } from '@nestjs/common';
import type { Response } from 'express';
import { databaseErrorSummary } from '../db/diagnostics.ts';
import { Prisma } from '../generated/prisma/client.ts';
import { t } from './i18n.ts';

/** Every error the API answers with on purpose. `message` is shown to the user, `code` is for the web app. */
export class ApiException extends HttpException {
  constructor(status: number, code: string, message: string, details?: Record<string, unknown>) {
    super({ statusCode: status, code, message, details }, status);
  }
}

export function fail(status: number, code: string, message: string, details?: Record<string, unknown>): never {
  throw new ApiException(status, code, message, details);
}
export const notFound = (): never => fail(404, 'NOT_FOUND', t('Không tìm thấy dữ liệu hoặc bạn không có quyền xem.'));
export const rule = (message: string, code = 'RULE_VIOLATED'): never => fail(422, code, message);
export const stateChanged = (): never => fail(409, 'STATE_CHANGED', t('Trạng thái đã thay đổi. Vui lòng tải lại trang.'));
export const duplicate = (message: string): never => fail(409, 'DUPLICATE', message);
/** Unwraps a row that must exist and be in scope. */
export const found = <T>(row: T | null | undefined): T => row ?? notFound();

/** Last line of defence: a rule that only the database noticed, usually because two requests ran at the same time. */
function fromDatabase(error: unknown): ApiException | null {
  if (!(error instanceof Prisma.PrismaClientKnownRequestError)) return null;
  if (error.code === 'P2002') return new ApiException(409, 'DUPLICATE', t('Dữ liệu này đã tồn tại.'));
  if (error.code === 'P2025') return new ApiException(404, 'NOT_FOUND', t('Không tìm thấy dữ liệu hoặc bạn không có quyền xem.'));
  if (error.code === 'P2003' || error.code === 'P2004') return new ApiException(422, 'RULE_VIOLATED', t('Dữ liệu đang được dùng ở nơi khác hoặc không hợp lệ.'));
  return null;
}

@Catch()
export class ErrorFilter implements ExceptionFilter {
  private readonly logger = new Logger('Error');

  catch(error: unknown, host: ArgumentsHost) {
    const response = host.switchToHttp().getResponse<Response>();
    const known = error instanceof ApiException ? error : fromDatabase(error);
    if (known) return void response.status(known.getStatus()).json(known.getResponse());
    if (error instanceof HttpException && error.getStatus() < 500) {
      const status = error.getStatus();
      const message =
        status === 429 ? t('Bạn thao tác quá nhanh. Vui lòng thử lại sau một phút.')
        : status === 413 ? t('Tệp vượt quá 10 MB.')
        : status === 404 ? t('Không tìm thấy dữ liệu hoặc bạn không có quyền xem.')
        : t('Dữ liệu gửi lên không hợp lệ.');
      return void response.status(status).json({ statusCode: status, code: 'REQUEST_REJECTED', message });
    }
    if (error instanceof Error && error.name.startsWith('PrismaClient')) {
      this.logger.error(databaseErrorSummary(error));
    } else {
      this.logger.error(error instanceof Error ? (error.stack ?? error.message) : String(error));
    }
    return void response.status(500).json({ statusCode: 500, code: 'INTERNAL', message: t('Máy chủ gặp lỗi. Vui lòng thử lại.') });
  }
}
