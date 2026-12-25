import { Transform } from 'class-transformer';
import { ExportQuery, ListQuery, OptionalDay, OptionalOneOf, OptionalRefId, OptionalText, OptionalUsername, RefId, Text } from '../../common/dto.ts';
import { Gender } from '../../generated/prisma/enums.ts';
import { ContactDto, PersonDto } from '../users/users.dto.ts';

const UpperCase = () => Transform(({ value }) => (typeof value === 'string' ? value.trim().toUpperCase() : value));

export class ProfileDto extends ContactDto {
  /** Only a school mentor has one. Ignored for every other role. */
  @OptionalText(100) position: string | null = null;
}
export class StudentDto extends PersonDto {
  @UpperCase() @Text('mã sinh viên', 20) studentCode: string;
  @RefId('lớp') classId: string;
  @OptionalDay() dateOfBirth: Date | null = null;
  @OptionalOneOf(Gender) gender: Gender | null = null;
}
export class CreateStudentDto extends PersonDto {
  /** Left empty, the server issues a free code with the same structure as the codes already stored. */
  @UpperCase() @OptionalText(20) studentCode: string | null = null;
  @RefId('lớp') classId: string;
  @OptionalDay() dateOfBirth: Date | null = null;
  @OptionalOneOf(Gender) gender: Gender | null = null;
}
export class LecturerDto extends PersonDto {
  @UpperCase() @Text('mã giảng viên', 20) lecturerCode: string;
  @OptionalText(30) academicTitle: string | null = null;
}
export class CreateLecturerDto extends PersonDto {
  /** Left empty, the server issues a free code with the same structure as the codes already stored. */
  @UpperCase() @OptionalText(20) lecturerCode: string | null = null;
  @OptionalText(30) academicTitle: string | null = null;
}
export class MentorDto extends PersonDto {
  @RefId('cơ sở tiếp nhận') hostSchoolId: string;
  @OptionalText(100) position: string | null = null;
}
export class CreateMentorDto extends MentorDto {
  /** Left empty, the server issues a free username with the same structure as the usernames already stored. */
  @OptionalUsername() username: string | null = null;
}

export class NextStudentCodeQuery {
  @RefId('lớp') classId: string;
}
export class StudentsQuery extends ListQuery {
  @OptionalRefId() classId?: string;
  /** Leaves out students who are already in this plan. */
  @OptionalRefId() notInPlan?: string;
}
export class StudentsExportQuery extends ExportQuery {
  @OptionalRefId() classId?: string;
  @OptionalRefId() notInPlan?: string;
}
export class LecturersQuery extends ListQuery {
  /** Counts only the groups of this plan. */
  @OptionalRefId() planId?: string;
}
export class LecturersExportQuery extends ExportQuery {
  @OptionalRefId() planId?: string;
}
export class MentorsQuery extends ListQuery {
  @OptionalRefId() hostSchoolId?: string;
}
export class MentorsExportQuery extends ExportQuery {
  @OptionalRefId() hostSchoolId?: string;
}
