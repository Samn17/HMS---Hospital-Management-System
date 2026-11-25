import {
  IsBoolean,
  IsNotEmpty,
  IsNumberString,
  IsOptional,
  IsString,
} from 'class-validator';

export class CreateDoctorDto {
  @IsString()
  @IsNotEmpty({ message: 'User ID is required' })
  userId: string;

  @IsString()
  @IsNotEmpty({ message: 'Full name is required' })
  fullName: string;

  @IsString()
  @IsOptional()
  specialization?: string;

  @IsString()
  @IsOptional()
  qualifications?: string;

  @IsNumberString({}, { message: 'Consultation fee must be a valid monetary decimal string' })
  @IsNotEmpty({ message: 'Consultation fee is required' })
  consultationFee: string;

  @IsBoolean()
  @IsOptional()
  isActive?: boolean;
}
