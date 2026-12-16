import { applyDecorators } from '@nestjs/common';
import { Transform, Type } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsIn, IsInt, IsNumber, IsOptional, Max, Min, ValidateNested } from 'class-validator';
import type { Semester } from '@edupractic/contract';
import { Day, ExportQuery, Flag, ListQuery, Moment, OneOf, OptionalOneOf, OptionalRefId, OptionalText, ReasonDto, RefId, Text } from '../../common/dto.ts';
import { t } from '../../common/i18n.ts';
import { DirectiveKind, PlanStatus, SupervisorKind } from '../../generated/prisma/enums.ts';

/** 1, 2, or 3 for the summer term. */
export const OptionalSemester = () =>
  applyDecorators(Transform(({ value }) => (value === '' || value === null || value === undefined ? null : Number(value))), IsOptional(), IsIn([1, 2, 3]));

export class PlanDto {
  @Transform(({ value }) => (typeof value === 'string' ? value.trim().toUpperCase() : value)) @Text('mã kế hoạch', 30) code: string;
  @Text('tên kế hoạch', 200) name: string;
  @RefId('năm học') academicYearId: string;
  @OptionalSemester() semester: Semester | null = null;
  @Day('ngày bắt đầu') startDate: Date;
  @Day('ngày kết thúc') endDate: Date;
  @OptionalText() objectives: string | null = null;
  @OptionalText(20_000) content: string | null = null;
}
export class PlansQuery extends ListQuery {
  @OptionalOneOf(PlanStatus) status?: PlanStatus;
  @OptionalRefId() academicYearId?: string;
  @OptionalSemester() semester: Semester | null = null;
}
export class PlansExportQuery extends ExportQuery {
  @OptionalOneOf(PlanStatus) status?: PlanStatus;
  @OptionalRefId() academicYearId?: string;
  @OptionalSemester() semester: Semester | null = null;
}
export class DirectiveDto {
  @OneOf(DirectiveKind, 'loại ý kiến') kind: DirectiveKind;
  @Text('nội dung chỉ đạo') content: string;
}
export class AnswerDto {
  @Text('nội dung phản hồi') answer: string;
}

const toNumber = ({ value }: { value: unknown }) => (value === '' || value === null ? NaN : Number(value));
const weight = { message: () => t('Hai trọng số phải là số nguyên và có tổng bằng 100.') };
const criterion = { message: () => t('Mỗi tiêu chí phải có tên và điểm tối đa lớn hơn 0.') };
const level = { message: () => t('Mỗi mức xếp loại phải có tên và điểm sàn từ 0 đến 10.') };
const twoDecimals = { maxDecimalPlaces: 2 };

class CriterionDto {
  @OneOf(SupervisorKind, 'phía đánh giá') evaluatorKind: SupervisorKind;
  @Text('tên tiêu chí', 200) name: string;
  @Transform(toNumber) @IsNumber(twoDecimals, criterion) @Min(0.01, criterion) @Max(999, criterion) maxScore: number;
}
class GradeLevelDto {
  @Text('tên mức xếp loại', 50) label: string;
  @Transform(toNumber) @IsNumber(twoDecimals, level) @Min(0, level) @Max(10, level) minScore: number;
  @Flag() isPassing: boolean;
}
export class EvaluationConfigDto {
  @Transform(toNumber) @IsInt(weight) @Min(0, weight) @Max(100, weight) lecturerWeight: number;
  @Transform(toNumber) @IsInt(weight) @Min(0, weight) @Max(100, weight) mentorWeight: number;
  @IsArray() @ArrayMaxSize(100) @ValidateNested({ each: true }) @Type(() => CriterionDto) criteria: CriterionDto[];
  @IsArray() @ArrayMaxSize(20) @ValidateNested({ each: true }) @Type(() => GradeLevelDto) gradeLevels: GradeLevelDto[];
}

export class RequirementDto extends ReasonDto {
  @Text('tên hạng mục', 200) title: string;
  @OptionalText() description: string | null = null;
  @Moment('hạn nộp') dueAt: Date;
  @Flag() isMandatory: boolean = true;
  @OneOf(SupervisorKind, 'bên duyệt') reviewerKind: SupervisorKind = 'LECTURER';
}
