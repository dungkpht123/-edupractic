import { applyDecorators } from '@nestjs/common';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';
import { Flag, Text } from '../../common/dto.ts';
import { type Label, t } from '../../common/i18n.ts';

/** Taken as typed: trimming would reject a password that ends with a space. */
const Password = (label: Label) => {
  const message = () => t('Vui lòng nhập {label}.', { label: t(label) });
  return applyDecorators(IsString({ message }), IsNotEmpty({ message }), MaxLength(200));
};

export class LoginDto {
  /** A username or the email address of the account. */
  @Text('email hoặc tên đăng nhập', 254) username: string;
  @Password('mật khẩu') password: string;
  /** Accepted so older clients still sign in. Every session lasts one day. */
  @Flag() remember: boolean = false;
}
export class ChangePasswordDto {
  @Password('mật khẩu hiện tại') currentPassword: string;
  @Password('mật khẩu mới') newPassword: string;
}
