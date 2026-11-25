import { IsString, IsOptional } from 'class-validator';

export class DischargePatientDto {
  @IsString()
  @IsOptional()
  notes?: string;
}
