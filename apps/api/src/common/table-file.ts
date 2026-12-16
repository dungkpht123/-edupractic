import { createRequire } from 'node:module';
import { StreamableFile } from '@nestjs/common';
import { fileURLToPath } from 'node:url';
import { stored, t } from './i18n.ts';
import { audit } from '../db/log.ts';
import type { PrismaService } from '../db/prisma.service.ts';

const require = createRequire(import.meta.url);
const fontPath = fileURLToPath(new URL('../assets/NotoSans-Regular.ttf', import.meta.url));

export interface TableColumn { header: string; kind?: 'text' | 'number' | 'score' | 'int' }
export interface TableSpec {
  title: string;
  /** Short name written in the audit log, not the private rows. */
  kind: string;
  fileName: string;
  planId?: string | null;
  planCode?: string | null;
  filter?: string;
  format: 'xlsx' | 'pdf';
  columns: TableColumn[];
  rows: (string | number | null)[][];
}

/** A leading = + - or @ would become a formula. Text columns stay text, so a code can keep its zeros. */
const asText = (value: string) => (/^[=+\-@\t\r]/.test(value) ? `'${value}` : value);

function cells(spec: TableSpec): (string | number | null)[][] {
  return spec.rows.length ? spec.rows : [[t('Không có dữ liệu phù hợp.')]];
}

async function xlsx(spec: TableSpec): Promise<Buffer> {
  const ExcelJS = require('exceljs') as typeof import('exceljs');
  const book = new ExcelJS.Workbook();
  const sheet = book.addWorksheet(spec.title.slice(0, 31));
  const columns = spec.rows.length ? spec.columns : [{ header: spec.columns[0]?.header ?? '', kind: 'text' as const }];
  sheet.addRow([spec.title]);
  sheet.addRow([t('Đã xuất lúc {at}', { at: new Date().toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' }) })]);
  sheet.addRow([t('Bộ lọc: {filter}', { filter: spec.filter || t('Không lọc') })]);
  sheet.addRow([]);
  const header = sheet.addRow(columns.map((column) => column.header));
  header.font = { bold: true };
  sheet.views = [{ state: 'frozen', ySplit: header.number }];
  sheet.autoFilter = { from: { row: header.number, column: 1 }, to: { row: header.number, column: columns.length } };
  for (const row of cells(spec)) {
    const added = sheet.addRow([]);
    row.forEach((value, index) => {
      const column = columns[index];
      const cell = added.getCell(index + 1);
      if (value === null || value === undefined || !column) return;
      if (column.kind === 'number' || column.kind === 'score' || column.kind === 'int') {
        cell.value = typeof value === 'number' ? value : Number(value);
        cell.numFmt = column.kind === 'int' ? '0' : '0.00';
        return;
      }
      cell.value = asText(String(value));
      cell.numFmt = '@';
    });
  }
  columns.forEach((column, index) => { sheet.getColumn(index + 1).width = Math.min(40, Math.max(14, column.header.length + 4)); });
  return Buffer.from(await book.xlsx.writeBuffer());
}

function pdf(spec: TableSpec): Promise<Buffer> {
  const PDFDocument = require('pdfkit');
  const columns = spec.rows.length ? spec.columns : [{ header: '' }];
  const landscape = columns.length > 6;
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', layout: landscape ? 'landscape' : 'portrait', margin: 36, bufferPages: true });
    const chunks: Buffer[] = [];
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
    doc.registerFont('body', fontPath);
    doc.font('body');
    const left = 36;
    const width = doc.page.width - 72;
    const colW = width / columns.length;
    let y = 36;
    const drawHeader = () => {
      doc.fontSize(8).fillColor('#333');
      let height = 16;
      columns.forEach((column, index) => {
        height = Math.max(height, doc.heightOfString(column.header, { width: colW - 6 }) + 6);
        doc.text(column.header, left + index * colW + 3, y + 3, { width: colW - 6 });
      });
      y += height;
      doc.fillColor('#000');
    };
    doc.fontSize(14).text(spec.title, left, y, { width });
    y = doc.y + 4;
    doc.fontSize(9).fillColor('#444').text(
      `${t('Đã xuất lúc {at}', { at: new Date().toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' }) })} · ${t('Bộ lọc: {filter}', { filter: spec.filter || t('Không lọc') })}`,
      left, y, { width },
    );
    y = doc.y + 8;
    doc.fillColor('#000');
    drawHeader();
    for (const row of cells(spec)) {
      doc.fontSize(9);
      const values = columns.map((_, index) => (row[index] === null || row[index] === undefined ? '' : String(row[index])));
      const height = Math.max(16, ...values.map((value) => doc.heightOfString(value, { width: colW - 6 }) + 6));
      if (y + height > doc.page.height - 42) {
        doc.addPage();
        y = 36;
        drawHeader();
      }
      values.forEach((value, index) => doc.text(value, left + index * colW + 3, y + 3, { width: colW - 6 }));
      y += height;
    }
    const range = doc.bufferedPageRange();
    for (let index = 0; index < range.count; index++) {
      doc.switchToPage(index);
      // An explicit text box below the bottom margin makes PDFKit add a page.
      const number = `${index + 1}/${range.count}`;
      doc.font('body').fontSize(8);
      doc.text(number, left + width - doc.widthOfString(number), doc.page.height - 28, { lineBreak: false });
    }
    doc.end();
  });
}

/** STT follows the exported set, starting at 1, and is not a stored identifier. */
function indexed(spec: TableSpec): TableSpec {
  if (!spec.rows.length) return spec;
  return {
    ...spec,
    columns: [{ header: 'STT', kind: 'int' }, ...spec.columns],
    rows: spec.rows.map((row, index) => [index + 1, ...row]),
  };
}

export async function tableFile(spec: TableSpec) {
  const file = indexed(spec);
  const body = file.format === 'pdf' ? await pdf(file) : await xlsx(file);
  const stamp = new Date().toISOString().slice(0, 16).replace(/[-:T]/g, '');
  const code = spec.planCode ? `-${spec.planCode}` : '';
  return {
    body,
    type: spec.format === 'pdf' ? 'application/pdf' : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    name: `${spec.fileName}${code}-${stamp}.${spec.format === 'pdf' ? 'pdf' : 'xlsx'}`,
    count: spec.rows.length,
    kind: spec.kind,
  };
}

export const asDownload = (file: { body: Buffer; type: string; name: string }) =>
  new StreamableFile(file.body, { type: file.type, length: file.body.length, disposition: `attachment; filename*=UTF-8''${encodeURIComponent(file.name)}` });

/** Writes the file and one audit line that records the kind and the row count, not the rows. */
export async function deliver(db: PrismaService, spec: TableSpec) {
  const file = await tableFile(spec);
  await db.write((tx) => audit(tx, 'export.create', stored('Xuất {kind} ({count} dòng)', { kind: spec.kind, count: file.count }), {
    planId: spec.planId, after: { format: spec.format, count: file.count },
  }));
  return asDownload(file);
}
