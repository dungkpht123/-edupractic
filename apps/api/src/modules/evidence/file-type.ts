import { rule } from '../../common/errors.ts';
import { t } from '../../common/i18n.ts';

const signatures: [type: string, bytes: number[], extension: RegExp][] = [
  ['application/pdf', [0x25, 0x50, 0x44, 0x46], /\.pdf$/i],
  ['application/vnd.openxmlformats-officedocument.wordprocessingml.document', [0x50, 0x4b, 0x03, 0x04], /\.docx$/i],
  ['image/jpeg', [0xff, 0xd8, 0xff], /\.jpe?g$/i],
  ['image/png', [0x89, 0x50, 0x4e, 0x47], /\.png$/i],
];
/** The first bytes decide the type and the extension must agree, so a renamed program is refused. */
export const detectType = (content: Buffer, name: string) =>
  signatures.find(([, bytes, extension]) => bytes.every((byte, i) => content[i] === byte) && extension.test(name))?.[0];

/** An upload that may be stored, with the name and type that are kept with it. */
export const checkFile = (file: Express.Multer.File) => ({
  content: file.buffer,
  originalName: file.originalname.slice(-255),
  mimeType: detectType(file.buffer, file.originalname) ?? rule(t('Tệp {name} không phải PDF, DOCX, JPG hoặc PNG.', { name: file.originalname })),
});
