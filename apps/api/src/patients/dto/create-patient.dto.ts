import {
  IsDateString,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
} from 'class-validator';

export class CreatePatientDto {
  @IsString()
  @IsNotEmpty({ message: 'Full name is required' })
  fullName: string;

  @IsString()
  @IsOptional()
  @Matches(/^(\d{5}-\d{7}-\d{1}|\d{13})?$/, {
    message: 'CNIC must be formatted as 42101-1234567-1 or 13 digits without dashes',
  })
  cnic?: string;

  @IsString()
  @IsNotEmpty({ message: 'Phone number is required' })
  phone: string;

  @IsDateString({}, { message: 'Date of birth must be a valid ISO date string' })
  @IsOptional()
  dob?: string;

  @IsString()
  @IsOptional()
  gender?: string;

  @IsString()
  @IsOptional()
  bloodGroup?: string;

  @IsString()
  @IsOptional()
  address?: string;

  @IsString()
  @IsOptional()
  allergies?: string;
}
