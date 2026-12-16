import { Day, Flag, OptionalText, RefId, Text } from '../../common/dto.ts';

export class AcademicYearDto {
  @Text('năm học', 20) name: string;
  @Day('ngày bắt đầu') startDate: Date;
  @Day('ngày kết thúc') endDate: Date;
}
export class MajorDto {
  @Text('mã ngành', 20) code: string;
  @Text('tên ngành', 150) name: string;
  @OptionalText(150) faculty: string | null = null;
  @Flag() isActive: boolean = true;
}
export class StudentClassDto {
  @Text('mã lớp', 30) code: string;
  @Text('tên lớp', 150) name: string;
  @RefId('ngành') majorId: string;
  /** The intake, like "K64". */
  @OptionalText(20) cohort: string | null = null;
  @Flag() isActive: boolean = true;
}
