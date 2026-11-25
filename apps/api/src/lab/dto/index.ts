import { IsString, IsOptional, IsArray, IsNotEmpty, ValidateNested, IsEnum, IsNumber, Min } from 'class-validator';
import { Type } from 'class-transformer';
import { LabBillingMode, ResultFlag, LabOrderStatus } from '@hms/shared';

export class WalkInLabOrderItemDto {
  @IsString()
  @IsNotEmpty()
  labTestId: string;
}

export class CreateWalkInLabOrderDto {
  @IsString()
  @IsNotEmpty()
  patientId: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => WalkInLabOrderItemDto)
  items: WalkInLabOrderItemDto[];

  @IsString()
  @IsOptional()
  notes?: string;
}

export class UpdateLabOrderItemDto {
  @IsString()
  @IsOptional()
  result?: string;

  @IsEnum(ResultFlag)
  @IsOptional()
  resultFlag?: ResultFlag;

  @IsString()
  @IsOptional()
  notes?: string;
}

export class UpdateOrderStatusDto {
  @IsEnum(LabOrderStatus)
  @IsNotEmpty()
  status: LabOrderStatus;
}

export class CreateLabBillDto {
  @IsEnum(LabBillingMode)
  billingMode: LabBillingMode;
  // For ACCOUNT mode, patientId must be set on the order
}

export class CreateLabTestDto {
  @IsString()
  @IsNotEmpty()
  name: string;

  @IsString()
  @IsNotEmpty()
  code: string;

  @IsString()
  @IsOptional()
  normalRange?: string;

  @IsString()
  @IsOptional()
  unit?: string;

  @IsNumber()
  @Min(0)
  price: number;

  @IsString()
  @IsOptional()
  category?: string;
}

export class UpdateLabTestDto {
  @IsString()
  @IsOptional()
  name?: string;

  @IsString()
  @IsOptional()
  normalRange?: string;

  @IsString()
  @IsOptional()
  unit?: string;

  @IsNumber()
  @IsOptional()
  @Min(0)
  price?: number;

  @IsString()
  @IsOptional()
  category?: string;
}

export class CreateLabAttachmentDto {
  @IsString()
  @IsNotEmpty()
  fileName: string;

  @IsString()
  @IsNotEmpty()
  fileUrl: string;

  @IsString()
  @IsNotEmpty()
  fileType: string;
}
