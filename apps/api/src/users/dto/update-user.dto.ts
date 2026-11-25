import {
  IsEmail,
  IsEnum,
  IsOptional,
  IsString,
  MinLength,
} from 'class-validator';
import { UserStatus } from '@hms/shared';

export class UpdateUserDto {
  @IsString()
  @IsOptional()
  fullName?: string;

  @IsEmail({}, { message: 'Email must be a valid email address' })
  @IsOptional()
  email?: string;

  @IsString()
  @IsOptional()
  roleId?: string;

  @IsEnum(UserStatus, { message: 'Status must be ACTIVE or INACTIVE' })
  @IsOptional()
  status?: UserStatus;

  @IsString()
  @MinLength(8, { message: 'New password must be at least 8 characters long' })
  @IsOptional()
  password?: string;
}
