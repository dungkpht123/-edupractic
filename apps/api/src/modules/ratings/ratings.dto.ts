import { Type } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsIn, IsInt, Max, Min, ValidateNested } from 'class-validator';
import type { SiteCriterion } from '@edupractic/contract';
import { ListQuery, OptionalDay, OptionalOneOf, OptionalText } from '../../common/dto.ts';
import { t } from '../../common/i18n.ts';
import { Role } from '../../generated/prisma/enums.ts';

const starsMessage = { message: () => t('Vui lòng chọn số sao.') };
const siteCriteria = ['LOOK', 'LAYOUT', 'EASE', 'FIT', 'CLEAR', 'FLOW', 'SPEED', 'STABLE', 'ACCURATE', 'TIME', 'EFFECT', 'REUSE'] as const;

export class SiteScoreDto {
  @IsIn(siteCriteria, { message: () => t('Vui lòng chọn số sao.') }) criterion: SiteCriterion;
  @Type(() => Number) @IsInt(starsMessage) @Min(1, starsMessage) @Max(5, starsMessage) stars: number;
}

export class SiteRatingDto {
  @Type(() => Number) @IsInt(starsMessage) @Min(1, starsMessage) @Max(5, starsMessage) stars: number;
  @IsArray() @ArrayMaxSize(12) @ValidateNested({ each: true }) @Type(() => SiteScoreDto) scores: SiteScoreDto[];
  @OptionalText(1000) comment: string | null = null;
}

export class SiteRatingsQuery extends ListQuery {
  @OptionalOneOf(Role) role?: Role;
  @OptionalDay() from?: Date | null;
  @OptionalDay() to?: Date | null;
}

export class SiteRatingsExportQuery extends SiteRatingsQuery {}
