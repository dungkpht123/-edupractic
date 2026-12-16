import { Body, Controller, Get, Patch, Post, Query } from '@nestjs/common';
import { ExportQuery, Id } from '../../common/dto.ts';
import { Access, OFFICE } from '../auth/access.ts';
import { AcademicYearDto, MajorDto, StudentClassDto } from './catalogs.dto.ts';
import { CatalogsService } from './catalogs.service.ts';

@Controller()
export class CatalogsController {
  constructor(private readonly catalogs: CatalogsService) {}

  @Access('ADMIN', ...OFFICE) @Get('academic-years') years() { return this.catalogs.years(); }
  @Access('ADMIN', ...OFFICE) @Get('academic-years/export') exportYears(@Query() query: ExportQuery) { return this.catalogs.exportYears(query); }
  @Access('ADMIN') @Post('academic-years') createYear(@Body() dto: AcademicYearDto) { return this.catalogs.saveYear(dto); }
  @Access('ADMIN') @Patch('academic-years/:id') updateYear(@Id() id: string, @Body() dto: AcademicYearDto) { return this.catalogs.saveYear(dto, id); }

  @Access('ADMIN', ...OFFICE) @Get('majors') majors() { return this.catalogs.majors(); }
  @Access('ADMIN', ...OFFICE) @Get('majors/export') exportMajors(@Query() query: ExportQuery) { return this.catalogs.exportMajors(query); }
  @Access('ADMIN') @Post('majors') createMajor(@Body() dto: MajorDto) { return this.catalogs.saveMajor(dto); }
  @Access('ADMIN') @Patch('majors/:id') updateMajor(@Id() id: string, @Body() dto: MajorDto) { return this.catalogs.saveMajor(dto, id); }

  @Access('ADMIN', ...OFFICE) @Get('classes') classes() { return this.catalogs.classes(); }
  @Access('ADMIN', ...OFFICE) @Get('classes/export') exportClasses(@Query() query: ExportQuery) { return this.catalogs.exportClasses(query); }
  @Access('ADMIN') @Post('classes') createClass(@Body() dto: StudentClassDto) { return this.catalogs.saveClass(dto); }
  @Access('ADMIN') @Patch('classes/:id') updateClass(@Id() id: string, @Body() dto: StudentClassDto) { return this.catalogs.saveClass(dto, id); }
}
