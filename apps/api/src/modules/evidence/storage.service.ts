import { randomUUID } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { mkdir, rm, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { Injectable } from '@nestjs/common';
import { notFound } from '../../common/errors.ts';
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

  async open(key: string) {
    const file = path.join(this.root, key);
    await stat(file).catch(notFound);
    return createReadStream(file);
  }

  async remove(keys: string[]) {
    await Promise.all(keys.map((key) => rm(path.join(this.root, key), { force: true })));
  }
}
