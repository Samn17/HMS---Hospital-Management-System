import { IsString, IsOptional, IsArray, IsNotEmpty, IsInt, Min, ValidateNested, IsNumber } from 'class-validator';
import { Type } from 'class-transformer';

export class CreateVisitDto {
  @IsString()
  @IsNotEmpty()
  appointmentId: string;
}

export class UpdateVisitDto {
  @IsString()
  @IsOptional()
  symptoms?: string;

  @IsOptional()
  vitals?: Record<string, any>;

  @IsString()
  @IsOptional()
  diagnosis?: string;

  @IsString()
  @IsOptional()
  notes?: string;
}

export class PrescriptionItemDto {
  @IsString()
  @IsNotEmpty()
  medicineName: string;

  @IsString()
  @IsOptional()
  medicineId?: string;

  @IsString()
  @IsNotEmpty()
  dose: string;

  @IsString()
  @IsNotEmpty()
  frequency: string;

  @IsInt()
  @IsOptional()
  @Min(1)
  durationDays?: number;

  @IsString()
  @IsOptional()
  instructions?: string;
}

export class CreatePrescriptionDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => PrescriptionItemDto)
  items: PrescriptionItemDto[];

  @IsString()
  @IsOptional()
  notes?: string;
}

export class LabOrderItemDto {
  @IsString()
  @IsNotEmpty()
  labTestId: string;
}

export class CreateLabOrderDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => LabOrderItemDto)
  items: LabOrderItemDto[];

  @IsString()
  @IsOptional()
  notes?: string;
}

export class CreateAdmissionRequestDto {
  @IsString()
  @IsNotEmpty()
  reason: string;
}
