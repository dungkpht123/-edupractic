import { applyDecorators, Param, type PipeTransform, ValidationPipe } from '@nestjs/common';
import { Transform, type TransformFnParams, Type } from 'class-transformer';
import {
  ArrayMaxSize, ArrayNotEmpty, IsArray, IsBoolean, IsDate, IsIn, IsInt, IsNotEmpty, IsOptional, IsString, Matches, Max, MaxLength, Min,
  type ValidationError,
} from 'class-validator';
import { fromDay, toDay } from './format.ts';
import { ApiException, notFound } from './errors.ts';
import { type Label, t } from './i18n.ts';

// Decorators for request bodies. Messages are functions, so they are translated for each request.
const uuid = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const required = (label: Label) => () => t('Vui lòng nhập {label}.', { label: t(label) });
const clean = ({ value }: TransformFnParams) => (typeof value === 'string' ? value.trim().normalize('NFC') : value);
const emptyToNull = (params: TransformFnParams) => clean(params) || null;
const limit = (max: number) => MaxLength(max, { message: () => t('Nội dung nhập dài tối đa {max} ký tự.', { max }) });

export const Text = (label: Label, max = 5000) =>
  applyDecorators(Transform(clean), IsString({ message: required(label) }), IsNotEmpty({ message: required(label) }), limit(max));
/** Empty text becomes null. Declare the property with `= null`, so a missing value is null too. */
export const OptionalText = (max = 5000) => applyDecorators(Transform(emptyToNull), IsOptional(), IsString(), limit(max));
export const Email = () =>
  applyDecorators(
    Transform((params) => emptyToNull(params)?.toLowerCase() ?? null), IsOptional(),
    Matches(/^[^\s@]+@[^\s@]+\.[^\s@]+$/, { message: () => t('Email không đúng định dạng.') }), limit(254),
  );
export const Username = () =>
  applyDecorators(
    Transform((params) => { const value = clean(params); return typeof value === 'string' ? value.toLowerCase() : value; }),
    IsNotEmpty({ message: required('tên đăng nhập') }),
    Matches(/^[a-z0-9._-]{3,50}$/, { message: () => t('Tên đăng nhập gồm 3 đến 50 ký tự: chữ không dấu, số, dấu chấm, gạch ngang, gạch dưới.') }),
  );
/** Empty text becomes null, so the server can issue a username. */
export const OptionalUsername = () =>
  applyDecorators(
    Transform((params) => { const value = emptyToNull(params); return typeof value === 'string' ? value.toLowerCase() : value; }),
    IsOptional(),
    Matches(/^[a-z0-9._-]{3,50}$/, { message: () => t('Tên đăng nhập gồm 3 đến 50 ký tự: chữ không dấu, số, dấu chấm, gạch ngang, gạch dưới.') }),
  );
/** YYYY-MM-DD, read as a DATE. */
export const Day = (label: Label) =>
  applyDecorators(
    Transform(({ value }) => {
      const day = typeof value === 'string' ? fromDay(value) : null;
      return day && !Number.isNaN(day.getTime()) && toDay(day) === value ? day : undefined;
    }),
    IsDate({ message: required(label) }),
  );
export const OptionalDay = () =>
  applyDecorators(Transform(({ value }) => (typeof value === 'string' && value ? fromDay(value) : null)), IsOptional(), IsDate({ message: () => t('Ngày không hợp lệ.') }));
/** A moment with its time zone, like 2026-10-05T00:30:00.000Z. */
export const Moment = (label: Label) =>
  applyDecorators(Transform(({ value }) => (typeof value === 'string' && value ? new Date(value) : undefined)), IsDate({ message: required(label) }));
export const RefId = (label: Label) => Matches(uuid, { message: () => t('Vui lòng chọn {label}.', { label: t(label) }) });
export const OptionalRefId = () => applyDecorators(Transform(emptyToNull), IsOptional(), Matches(uuid));
export const RefIds = (message: Label) =>
  applyDecorators(IsArray({ message: () => t(message) }), ArrayNotEmpty({ message: () => t(message) }), ArrayMaxSize(5000), Matches(uuid, { each: true }));
export const OneOf = (values: object, label: Label) => IsIn(Object.values(values), { message: () => t('Vui lòng chọn {label}.', { label: t(label) }) });
export const OptionalOneOf = (values: object) => applyDecorators(Transform(emptyToNull), IsOptional(), IsIn(Object.values(values)));
export const Flag = () => IsBoolean();

/** Missing on purpose in some cases, so the service asks for it with `needReason`. */
export class ReasonDto {
  @OptionalText(1000) reason: string | null = null;
}
export function needReason(dto: ReasonDto | undefined): string {
  if (!dto?.reason) throw new ApiException(400, 'REASON_REQUIRED', t('Vui lòng nhập lý do.'), { field: 'reason' });
  return dto.reason;
}

// Lists ----------------------------------------------------------------------
export class ListQuery {
  @Type(() => Number) @IsInt() @Min(1) page: number = 1;
  /** Lists for choosing people ask for everything at once. One intake has about two thousand students. */
  @Type(() => Number) @IsInt() @Min(1) @Max(5000) pageSize: number = 20;
  @Transform(clean) @IsOptional() @IsString() @MaxLength(100) search?: string;
  @Transform(emptyToNull) @IsOptional() @Matches(/^[A-Za-z]+$/) sort?: string;
  @Transform(emptyToNull) @IsOptional() @IsIn(['asc', 'desc']) dir?: 'asc' | 'desc';
}

const splitIds = ({ value }: TransformFnParams) => (typeof value === 'string' && value ? value.split(',') : []);
/** Same filters as the list, plus which rows and which file to build. */
export class ExportQuery extends ListQuery {
  @IsIn(['xlsx', 'pdf']) format: 'xlsx' | 'pdf' = 'xlsx';
  @IsIn(['all', 'page', 'selected']) scope: 'all' | 'page' | 'selected' = 'all';
  @Transform(splitIds) @IsArray() @ArrayMaxSize(5000) @Matches(/^(?:[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}|\d+)(?::[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})?$/i, { each: true }) ids: string[] = [];
  @Transform(splitIds) @IsArray() @ArrayMaxSize(5000) @Matches(/^(?:[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}|\d+)(?::[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})?$/i, { each: true }) exclude: string[] = [];
}

// Path and pipe --------------------------------------------------------------
const uuidOr404: PipeTransform<string, string> = { transform: (value) => (uuid.test(value) ? value : notFound()) };
/** A path parameter that holds the id of a row. */
export const Id = (name = 'id') => Param(name, uuidOr404);

function firstError(errors: ValidationError[]): { field: string; message: string } {
  const error = errors[0]!;
  if (error.children?.length) return firstError(error.children);
  return { field: error.property, message: Object.values(error.constraints ?? {})[0] ?? '' };
}
/** Fields that a DTO does not declare are dropped, so nobody can set a status or an owner by hand. */
export const validation = () =>
  new ValidationPipe({
    transform: true, whitelist: true, stopAtFirstError: true,
    exceptionFactory: (errors) => {
      const { field, message } = firstError(errors);
      // Messages written by class-validator are for developers and name the field in English.
      const isOurs = !message.startsWith(field) && !message.startsWith('each value');
      return new ApiException(400, 'INVALID_INPUT', isOurs ? message : t('Dữ liệu gửi lên không hợp lệ.'), { field });
    },
  });
