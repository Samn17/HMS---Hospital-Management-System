import {
  IsNotEmpty,
  IsNumberString,
  IsOptional,
  IsString,
} from 'class-validator';

export class CreateDiscountDto {
  @IsNumberString({}, { message: 'Discount amount must be a valid positive monetary decimal string' })
  @IsNotEmpty({ message: 'Discount amount is required' })
  amount: string;

  @IsString()
  @IsNotEmpty({ message: 'Reason for discount is required' })
  reason: string;

  @IsString()
  @IsOptional()
  accountItemId?: string; // If provided, applies to specific AccountItem. If omitted, applies to account.
}
