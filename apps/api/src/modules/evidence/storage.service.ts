import { randomUUID } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { mkdir, rm, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { Injectable } from '@nestjs/common';
import { fail } from '../../common/errors.ts';
import { t } from '../../common/i18n.ts';
import { config } from '../../config.ts';

/** Keeps uploads on disk under random names, outside of anything a web server publishes. */
@Injectable()
export class StorageService {
  private readonly root = path.resolve(config.storageDir);

  async save(content: Buffer): Promise<string> {
    const name = randomUUID();
    const key = `${name.slice(0, 2)}/${name}`;
    const file = path.join(this.root, key);
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, content, { flag: 'wx' });
    return key;
  }

  /** The disk of a free host is emptied on every restart, so a known file may be gone. */
  async open(key: string) {
    const file = path.join(this.root, key);
    await stat(file).catch(() => fail(404, 'FILE_GONE', t('Tệp không còn trên máy chủ. Hãy đề nghị người gửi nộp lại hoặc gửi link.')));
    return createReadStream(file);
  }

  async remove(keys: string[]) {
    await Promise.all(keys.map((key) => rm(path.join(this.root, key), { force: true })));
  }
}
