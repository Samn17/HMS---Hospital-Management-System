import { IsString, IsNotEmpty, IsOptional, IsInt, Min } from 'class-validator';

export class CreateMedicineDto {
  @IsString()
  @IsNotEmpty()
  name: string;

  @IsString()
  @IsOptional()
  genericName?: string;

  @IsString()
  @IsOptional()
  category?: string;

  @IsString()
  @IsNotEmpty()
  unit: string;

  @IsInt()
  @Min(0)
  @IsOptional()
  lowStockThreshold?: number;
}
