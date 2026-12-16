import { ListQuery, OneOf, OptionalOneOf, OptionalRefId, OptionalText, Text } from '../../common/dto.ts';
import { DocumentCategory } from '../../generated/prisma/enums.ts';

/** Sent as multipart/form-data together with one file in the field "file". */
export class DocumentDto {
  @OneOf(DocumentCategory, 'loại tài liệu') category: DocumentCategory;
  @Text('tên tài liệu', 200) title: string;
  @OptionalText(2000) description: string | null = null;
  /** Missing: for everyone in the plan. */
  @OptionalRefId() groupId: string | null = null;
  /** The evidence item that has to follow this form. */
  @OptionalRefId() requirementId: string | null = null;
}
export class DocumentsQuery extends ListQuery {
  @OptionalOneOf(DocumentCategory) category?: DocumentCategory;
}
