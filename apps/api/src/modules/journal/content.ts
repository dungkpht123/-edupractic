import sanitizeHtml from 'sanitize-html';
import sharp from 'sharp';
import { rule } from '../../common/errors.ts';
import { t } from '../../common/i18n.ts';

const MAX_TEXT = 5000;
const MAX_IMAGES = 5;
/** The editor makes pictures smaller than this before they are sent. They are kept in the database, so they have to stay small. */
const MAX_IMAGE_BYTES = 200 * 1024;
const picture = /^data:image\/(?:jpeg|png|webp);base64,([A-Za-z0-9+/]+={0,2})$/;
const isWebp = (bytes: Buffer) => bytes.toString('latin1', 0, 4) === 'RIFF' && bytes.toString('latin1', 8, 12) === 'WEBP';
const isPicture = (bytes: Buffer) =>
  isWebp(bytes) || bytes.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff])) || bytes.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47]));

/** Every picture is stored as WebP. Most arrive that way; some browsers cannot make it and send JPEG. */
async function toWebp(html: string): Promise<string> {
  const parts = html.split(/(data:image\/[a-z]+;base64,[A-Za-z0-9+/=]+)/);
  for (let i = 1; i < parts.length; i += 2) {
    const bytes = Buffer.from(parts[i]!.slice(parts[i]!.indexOf(',') + 1), 'base64');
    if (isWebp(bytes)) continue;
    const webp = await sharp(bytes, { limitInputPixels: 25_000_000 }).rotate().resize({ width: 1280, height: 1280, fit: 'inside', withoutEnlargement: true }).webp({ quality: 80 }).toBuffer()
      .catch(() => rule(t('Có ảnh không đọc được. Hãy xóa ảnh đó rồi chèn lại bằng nút Chèn ảnh.')));
    parts[i] = `data:image/webp;base64,${webp.toString('base64')}`;
  }
  return parts.join('');
}

const blocks = /<br \/>|<\/(?:p|li|h3|blockquote)>/g;
const plain = (html: string) =>
  sanitizeHtml(html.replace(/<li>/g, '• ').replace(blocks, '\n'), { allowedTags: [], allowedAttributes: {} })
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/\u00a0/g, ' ').replace(/\s*\n\s*/g, '\n').trim();

/** What the editor sent, reduced to what a journal may hold, and the same as plain text for lists, search and exported files. */
export async function readContent(html: string): Promise<{ content: string; contentText: string }> {
  let images = 0;
  const content = sanitizeHtml(html.normalize('NFC'), {
    allowedTags: ['p', 'br', 'strong', 'em', 'u', 's', 'h3', 'ul', 'ol', 'li', 'blockquote', 'a', 'img'],
    allowedAttributes: { a: ['href', 'target', 'rel'], img: ['src', 'alt'] },
    allowedSchemes: ['http', 'https', 'mailto'], allowedSchemesByTag: { img: ['data'] }, allowProtocolRelative: false,
    transformTags: { a: (tagName, { href = '' }) => ({ tagName, attribs: { href, target: '_blank', rel: 'noopener noreferrer' } }) },
    exclusiveFilter: ({ tag, attribs }) => {
      if (tag !== 'img') return false;
      const [, data] = picture.exec(attribs.src ?? '') ?? [];
      const bytes = Buffer.from(data ?? '', 'base64');
      if (!isPicture(bytes)) return true;
      if (bytes.length > MAX_IMAGE_BYTES) rule(t('Có ảnh quá lớn. Hãy xóa ảnh đó rồi chèn lại bằng nút Chèn ảnh.'));
      if (++images > MAX_IMAGES) rule(t('Mỗi nhật ký có tối đa {max} ảnh.', { max: MAX_IMAGES }));
      return false;
    },
  });
  const text = plain(content);
  if (!text) rule(t('Vui lòng nhập {label}.', { label: t('nội dung công việc') }));
  if (text.length > MAX_TEXT) rule(t('Nội dung nhập dài tối đa {max} ký tự.', { max: MAX_TEXT }));
  return { content: await toWebp(content), contentText: images ? `${text}\n[${images} ảnh]` : text };
}
