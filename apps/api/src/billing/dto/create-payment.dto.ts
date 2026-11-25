import {
  IsNotEmpty,
  IsNumberString,
  IsOptional,
  IsString,
} from 'class-validator';

export class CreatePaymentDto {
  @IsNumberString({}, { message: 'Amount must be a valid positive monetary decimal string' })
  @IsNotEmpty({ message: 'Amount is required' })
  amount: string;

  @IsString()
  @IsOptional()
  method?: string; // CASH, CARD, ONLINE, CHEQUE

  @IsString()
  @IsOptional()
  accountItemId?: string; // Optional: direct payment on specific item
}

export class CreateRefundDto {
  @IsNumberString({}, { message: 'Amount must be a valid monetary decimal string' })
  @IsNotEmpty({ message: 'Refund amount is required' })
  amount: string;

  @IsString()
  @IsNotEmpty({ message: 'Reason for refund is required' })
  reason: string;
}

export class CreateManualItemDto {
  @IsString()
  @IsNotEmpty({ message: 'Source is required (e.g. CONSULTATION, PROCEDURE, SERVICE)' })
  source: string;

  @IsString()
  @IsNotEmpty({ message: 'Description is required' })
  description: string;

  @IsOptional()
  quantity?: number;

  @IsNumberString({}, { message: 'Unit price must be a valid monetary decimal string' })
  @IsNotEmpty({ message: 'Unit price is required' })
  unitPrice: string;
}

export class CreateDueApprovalDto {
  @IsString()
  @IsNotEmpty({ message: 'Reason for due approval is required' })
  reason: string;

  @IsOptional()
  expiresAt?: string;
}
