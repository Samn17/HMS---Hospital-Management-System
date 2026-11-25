import {
  IsBoolean,
  IsEnum,
  IsInt,
  IsNumberString,
  IsOptional,
  IsString,
  Min,
} from 'class-validator';
import { RentMode } from '@hms/shared';

export class UpdateSettingsDto {
  @IsString()
  @IsOptional()
  hospitalName?: string;

  @IsString()
  @IsOptional()
  hospitalAddress?: string;

  @IsString()
  @IsOptional()
  hospitalPhone?: string;

  @IsString()
  @IsOptional()
  timezone?: string;

  @IsEnum(RentMode, { message: 'Rent mode must be HOURS_24 or CALENDAR' })
  @IsOptional()
  rentMode?: RentMode;

  @IsBoolean()
  @IsOptional()
  rentCompletedPeriodsOnly?: boolean;

  @IsInt()
  @Min(1)
  @IsOptional()
  nearExpiryDays?: number;

  @IsInt()
  @Min(1)
  @IsOptional()
  lowStockGlobalThreshold?: number;

  @IsBoolean()
  @IsOptional()
  checkoutRequiresZeroBalance?: boolean;

  @IsBoolean()
  @IsOptional()
  taxEnabled?: boolean;

  @IsNumberString()
  @IsOptional()
  taxRate?: string;

  @IsString()
  @IsOptional()
  taxLabel?: string;

  @IsBoolean()
  @IsOptional()
  taxInclusive?: boolean;
}
