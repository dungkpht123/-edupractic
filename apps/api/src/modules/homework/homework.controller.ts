import { Body, Controller, Delete, Get, Patch, Post, StreamableFile, UploadedFile, UploadedFiles, UseInterceptors } from '@nestjs/common';
import { FileInterceptor, FilesInterceptor } from '@nestjs/platform-express';
import { ApiConsumes } from '@nestjs/swagger';
import { memoryStorage } from 'multer';
import { Id, needReason, ReasonDto } from '../../common/dto.ts';
import { Access, EVERYONE, STAFF, SUPERVISORS } from '../auth/access.ts';
import { MAX_FILE_SIZE, MAX_FILES } from '../evidence/evidence.service.ts';
import { HandInDto, HomeworkDto, PassDto } from './homework.dto.ts';
import { HomeworkService } from './homework.service.ts';

// One file more than allowed gets through, so the service can explain the limit.
const uploads = (files: number) => ({ storage: memoryStorage(), limits: { fileSize: MAX_FILE_SIZE, files }, defParamCharset: 'utf8' });
/** Always sent as a download, so a browser never opens an uploaded file on this site. */
const asDownload = ({ content, file }: Awaited<ReturnType<HomeworkService['template']>>) =>
  new StreamableFile(content, { type: file.mimeType, length: file.sizeBytes, disposition: `attachment; filename*=UTF-8''${encodeURIComponent(file.originalName)}` });

@Controller()
export class HomeworkController {
  constructor(private readonly homework: HomeworkService) {}

  @Access(...EVERYONE) @Get('activities/:id/homework') list(@Id() id: string) { return this.homework.list(id); }
  @Access(...SUPERVISORS) @Post('activities/:id/homework')
  @ApiConsumes('multipart/form-data') @UseInterceptors(FileInterceptor('file', uploads(1)))
  give(@Id() id: string, @Body() dto: HomeworkDto, @UploadedFile() file?: Express.Multer.File) { return this.homework.give(id, dto, file); }
  @Access(...SUPERVISORS) @Patch('homework/:id')
  @ApiConsumes('multipart/form-data') @UseInterceptors(FileInterceptor('file', uploads(1)))
  update(@Id() id: string, @Body() dto: HomeworkDto, @UploadedFile() file?: Express.Multer.File) { return this.homework.update(id, dto, file); }
  @Access(...SUPERVISORS) @Delete('homework/:id') remove(@Id() id: string) { return this.homework.remove(id); }
  @Access(...EVERYONE) @Get('homework/:id/file') async file(@Id() id: string) { return asDownload(await this.homework.template(id)); }

  @Access(...STAFF) @Get('homework/:id/submissions') submissions(@Id() id: string) { return this.homework.submissions(id); }
  @Access('STUDENT') @Post('homework/:id/submissions')
  @ApiConsumes('multipart/form-data') @UseInterceptors(FilesInterceptor('files', MAX_FILES + 1, uploads(MAX_FILES + 1)))
  handIn(@Id() id: string, @Body() dto: HandInDto, @UploadedFiles() files: Express.Multer.File[] = []) { return this.homework.handIn(id, dto, files); }
  @Access('STUDENT') @Post('homework-submissions/:id/recall') recall(@Id() id: string) { return this.homework.recall(id); }
  @Access(...SUPERVISORS) @Post('homework-submissions/:id/confirm') pass(@Id() id: string, @Body() dto: PassDto) { return this.homework.pass(id, dto.comment); }
  @Access(...SUPERVISORS) @Post('homework-submissions/:id/request-revision')
  requestRevision(@Id() id: string, @Body() dto: ReasonDto) { return this.homework.requestRevision(id, needReason(dto)); }
  @Access(...EVERYONE) @Get('homework-files/:id/download') async download(@Id() id: string) { return asDownload(await this.homework.download(id)); }
}
