import { randomBytes } from 'node:crypto';
import { hash, verify } from '@node-rs/argon2';
import { rule } from '../../common/errors.ts';
import { t } from '../../common/i18n.ts';

// Argon2id with the parameters recommended by OWASP (19 MiB, 2 passes), the defaults of this library.
export const hashPassword = (password: string) => hash(password);

// Verified when the account does not exist, so both cases take the same time.
const nobody = hash(randomBytes(16));
export const verifyPassword = async (stored: string | null | undefined, password: string) => {
  const matches = await verify(stored ?? (await nobody), password);
  return matches && !!stored;
};

const tooCommon = ['1234567890', '0123456789', '0987654321', 'password123', 'password1234', 'qwertyuiop', 'qwerty1234', 'matkhau123', 'abcd123456', 'abc1234567'];
export function checkNewPassword(password: string, username: string) {
  if (password.length < 10) rule(t('Mật khẩu mới phải có ít nhất 10 ký tự.'));
  const lower = password.toLowerCase();
  if (tooCommon.includes(lower) || new Set(lower).size < 4 || lower.startsWith(username.toLowerCase())) {
    rule(t('Mật khẩu này quá dễ đoán. Vui lòng chọn mật khẩu khác.'));
  }
}

/** Shown once to the administrator. Letters and digits that look alike are left out. */
export function randomPassword(): string {
  const alphabet = 'abcdefghjkmnpqrstuvwxyz23456789';
  // 31 characters do not divide 256, so larger bytes are skipped to keep every character equally likely.
  const characters: string[] = [];
  while (characters.length < 12) {
    for (const byte of randomBytes(16)) if (byte < 248 && characters.length < 12) characters.push(alphabet[byte % 31]!);
  }
  return `Edu-${characters.slice(0, 6).join('')}-${characters.slice(6).join('')}`;
}
