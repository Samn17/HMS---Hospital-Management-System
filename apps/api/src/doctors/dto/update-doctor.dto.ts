import {
  IsBoolean,
  IsNumberString,
  IsOptional,
  IsString,
} from 'class-validator';

export class UpdateDoctorDto {
  @IsString()
  @IsOptional()
  fullName?: string;

  @IsString()
  @IsOptional()
  specialization?: string;

  @IsString()
  @IsOptional()
  qualifications?: string;

  @IsNumberString({}, { message: 'Consultation fee must be a valid monetary decimal string' })
  @IsOptional()
  consultationFee?: string;

  @IsBoolean()
  @IsOptional()
  isActive?: boolean;
}
