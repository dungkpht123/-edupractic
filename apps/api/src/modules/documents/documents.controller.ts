import { Body, Controller, Delete, Get, Post, Query, StreamableFile, UploadedFile, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiConsumes } from '@nestjs/swagger';
import { memoryStorage } from 'multer';
import { Id } from '../../common/dto.ts';
import { Access, EVERYONE, SUPERVISORS } from '../auth/access.ts';
import { MAX_FILE_SIZE } from '../evidence/evidence.service.ts';
import { DocumentDto, DocumentsQuery } from './documents.dto.ts';
import { DocumentsService } from './documents.service.ts';

const upload = { storage: memoryStorage(), limits: { fileSize: MAX_FILE_SIZE, files: 1 }, defParamCharset: 'utf8' };

@Controller()
export class DocumentsController {
  constructor(private readonly documents: DocumentsService) {}

  @Access(...EVERYONE) @Get('plans/:id/documents') list(@Id() id: string, @Query() query: DocumentsQuery) { return this.documents.list(id, query); }
  @Access('MANAGER', ...SUPERVISORS) @Post('plans/:id/documents')
  @ApiConsumes('multipart/form-data') @UseInterceptors(FileInterceptor('file', upload))
  create(@Id() id: string, @Body() dto: DocumentDto, @UploadedFile() file?: Express.Multer.File) { return this.documents.create(id, dto, file); }
  @Access('MANAGER', ...SUPERVISORS) @Delete('documents/:id') remove(@Id() id: string) { return this.documents.remove(id); }

  /** Always sent as a download, so a browser never opens an uploaded file on this site. */
  @Access(...EVERYONE) @Get('documents/:id/download')
  async download(@Id() id: string) {
    const { content, file } = await this.documents.download(id);
    return new StreamableFile(content, {
      type: file.mimeType, length: file.sizeBytes, disposition: `attachment; filename*=UTF-8''${encodeURIComponent(file.originalName)}`,
    });
  }
}
