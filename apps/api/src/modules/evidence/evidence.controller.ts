import { Body, Controller, Get, Post, Query, StreamableFile, UploadedFiles, UseInterceptors } from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';
import { ApiConsumes } from '@nestjs/swagger';
import { memoryStorage } from 'multer';
import { Id, needReason, ReasonDto } from '../../common/dto.ts';
import { Access, EVERYONE, STAFF, SUPERVISORS } from '../auth/access.ts';
import { ClosuresService } from './closures.service.ts';
import { ConfirmDto, EvidenceExportQuery, EvidenceQuery, SubmitDto } from './evidence.dto.ts';
import { EvidenceService, MAX_FILE_SIZE, MAX_FILES } from './evidence.service.ts';

// One file more than allowed gets through, so the service can explain the limit.
const uploads = { storage: memoryStorage(), limits: { fileSize: MAX_FILE_SIZE, files: MAX_FILES + 1 }, defParamCharset: 'utf8' };

@Controller()
export class EvidenceController {
  constructor(
    private readonly evidence: EvidenceService,
    private readonly closures: ClosuresService,
  ) {}

  @Access(...STAFF) @Get('plans/:id/submissions') list(@Id() id: string, @Query() query: EvidenceQuery) { return this.evidence.list(id, query); }
  @Access(...STAFF) @Get('plans/:id/submissions/export') exportList(@Id() id: string, @Query() query: EvidenceExportQuery) { return this.evidence.exportList(id, query); }
  @Access(...EVERYONE) @Get('enrollments/:id/submissions') ofStudent(@Id() id: string) { return this.evidence.ofStudent(id); }

  /** Which plan an item belongs to, so a link from a notice can open the right one. */
  @Access(...EVERYONE) @Get('requirements/:id') requirement(@Id() id: string) { return this.evidence.requirement(id); }

  @Access('STUDENT') @Post('enrollments/:id/requirements/:requirementId/submissions')
  @ApiConsumes('multipart/form-data') @UseInterceptors(FilesInterceptor('files', MAX_FILES + 1, uploads))
  submit(@Id() id: string, @Id('requirementId') requirementId: string, @Body() dto: SubmitDto, @UploadedFiles() files: Express.Multer.File[] = []) {
    return this.evidence.submit(id, requirementId, dto.note, files);
  }
  @Access('STUDENT') @Post('submissions/:id/recall') recall(@Id() id: string) { return this.evidence.recall(id); }
  @Access(...SUPERVISORS) @Post('submissions/:id/confirm') confirm(@Id() id: string, @Body() dto: ConfirmDto) { return this.evidence.confirm(id, dto.comment); }
  @Access(...SUPERVISORS) @Post('submissions/:id/request-revision')
  requestRevision(@Id() id: string, @Body() dto: ReasonDto) { return this.evidence.requestRevision(id, needReason(dto)); }

  @Access('LECTURER') @Get('plans/:id/submission-closures') closureList(@Id() id: string) { return this.closures.list(id); }
  @Access('LECTURER') @Post('groups/:id/requirements/:requirementId/close')
  close(@Id() id: string, @Id('requirementId') requirementId: string) { return this.closures.close(id, requirementId); }
  @Access('LECTURER') @Post('groups/:id/requirements/:requirementId/reopen')
  reopen(@Id() id: string, @Id('requirementId') requirementId: string) { return this.closures.reopen(id, requirementId); }

  /** Always sent as a download, so a browser never opens an uploaded file on this site. */
  @Access(...EVERYONE) @Get('submission-files/:id/download')
  async download(@Id() id: string) {
    const { content, file } = await this.evidence.download(id);
    return new StreamableFile(content, {
      type: file.mimeType, length: file.sizeBytes, disposition: `attachment; filename*=UTF-8''${encodeURIComponent(file.originalName)}`,
    });
  }
}
