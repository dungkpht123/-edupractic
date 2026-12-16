import { ListQuery, Moment, OptionalOneOf, Text } from '../../common/dto.ts';

export class MessageDto {
  @Text('nội dung tin nhắn', 4000) content: string;
}
export class ReadDto {
  /** The time of the last message that was on the screen, so one that arrives meanwhile stays unread. */
  @Moment('thời điểm đã đọc') until: Date;
}
const kinds = ['STUDENT', 'GROUP'] as const;
export class ThreadsQuery extends ListQuery {
  @OptionalOneOf(kinds) kind?: (typeof kinds)[number];
}
