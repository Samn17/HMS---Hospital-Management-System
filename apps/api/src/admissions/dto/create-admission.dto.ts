import { IsString, IsNotEmpty, IsOptional } from 'class-validator';

export class CreateAdmissionDto {
  @IsString()
  @IsNotEmpty()
  patientId: string;

  @IsString()
  @IsNotEmpty()
  bedId: string;

  @IsString()
  @IsOptional()
  notes?: string;
}
