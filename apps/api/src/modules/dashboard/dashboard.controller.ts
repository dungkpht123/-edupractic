import { Controller, Get, Query } from '@nestjs/common';
import { OptionalRefId } from '../../common/dto.ts';
import { Access, EVERYONE } from '../auth/access.ts';
import { DashboardService } from './dashboard.service.ts';

class DashboardQuery {
  @OptionalRefId() planId?: string;
}

@Controller('dashboard')
export class DashboardController {
  constructor(private readonly dashboard: DashboardService) {}

  @Access('ADMIN', ...EVERYONE) @Get() read(@Query() query: DashboardQuery) { return this.dashboard.read(query.planId); }
}
