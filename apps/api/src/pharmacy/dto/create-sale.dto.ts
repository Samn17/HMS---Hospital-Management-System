import {
  IsString,
  IsNotEmpty,
  IsOptional,
  IsArray,
  ValidateNested,
  IsInt,
  Min,
  IsIn,
  IsNumber,
} from 'class-validator';
import { Type } from 'class-transformer';

export class SaleItemInputDto {
  @IsString()
  @IsNotEmpty()
  medicineId: string;

  @IsInt()
  @Min(1)
  @Type(() => Number)
  quantity: number;

  @IsNumber()
  @IsOptional()
  @Type(() => Number)
  unitPrice?: number;
}

export class CreateSaleDto {
  @IsString()
  @IsOptional()
  @IsIn(['DIRECT', 'ACCOUNT', 'CASH_POS', 'PATIENT_ACCOUNT'])
  billingMode?: string;

  @IsString()
  @IsOptional()
  @IsIn(['CASH_POS', 'PATIENT_ACCOUNT', 'DIRECT', 'ACCOUNT'])
  mode?: string;

  @IsString()
  @IsOptional()
  patientId?: string;

  @IsString()
  @IsOptional()
  patientMR?: string;

  @IsString()
  @IsOptional()
  walkInName?: string;

  @IsString()
  @IsOptional()
  walkInPhone?: string;

  @IsString()
  @IsOptional()
  prescriptionId?: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SaleItemInputDto)
  items: SaleItemInputDto[];

  @IsString()
  @IsOptional()
  paymentMethod?: string;
}
