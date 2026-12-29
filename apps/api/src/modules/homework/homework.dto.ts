import { applyDecorators } from '@nestjs/common';
import { Matches } from 'class-validator';
import { Moment, OptionalText, Text } from '../../common/dto.ts';
import { t } from '../../common/i18n.ts';

/** Only web addresses. Anything else, like javascript:, must never end up in a link on the page. */
const OptionalLink = () => applyDecorators(OptionalText(1000), Matches(/^https?:\/\/[^\s/]+\.\S+$/i, { message: () => t('Link phải bắt đầu bằng http:// hoặc https://.') }));

/** Sent as multipart/form-data, with at most one file in the field "file". */
export class HomeworkDto {
  @Text('tên bài tập', 200) title: string;
  @OptionalText() instructions: string | null = null;
  @OptionalLink() linkUrl: string | null = null;
  @Moment('hạn nộp') dueAt: Date;
}
/** Sent as multipart/form-data, with up to five files in the field "files". */
export class HandInDto {
  @OptionalText(2000) note: string | null = null;
  @OptionalLink() linkUrl: string | null = null;
}
export class PassDto {
  @OptionalText(2000) comment: string | null = null;
}
