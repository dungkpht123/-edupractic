import { Body, Controller, Get, Put, Query } from '@nestjs/common';
import type { Role } from '../../generated/prisma/enums.ts';
import { Access, EVERYONE } from '../auth/access.ts';
import { SiteRatingDto, SiteRatingsExportQuery, SiteRatingsQuery } from './ratings.dto.ts';
import { RatingsService } from './ratings.service.ts';

const RATERS: Role[] = ['ADMIN', ...EVERYONE];

@Controller('site-ratings')
export class RatingsController {
  constructor(private readonly ratings: RatingsService) {}

  @Access(...RATERS) @Get('mine') mine() { return this.ratings.mine(); }
  @Access(...RATERS) @Put('mine') save(@Body() dto: SiteRatingDto) { return this.ratings.save(dto); }
  @Access('ADMIN', 'SUPER_ADMIN') @Get('export') exportRatings(@Query() query: SiteRatingsExportQuery) { return this.ratings.exportRatings(query); }
  @Access('ADMIN', 'SUPER_ADMIN') @Get() list(@Query() query: SiteRatingsQuery) { return this.ratings.list(query); }
}
