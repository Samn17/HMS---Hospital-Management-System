import {
  IsDateString,
  IsNotEmpty,
  IsOptional,
  IsString,
} from 'class-validator';

export class CreateAppointmentDto {
  @IsString()
  @IsNotEmpty({ message: 'Patient ID is required' })
  patientId: string;

  @IsString()
  @IsNotEmpty({ message: 'Doctor ID is required' })
  doctorId: string;

  @IsDateString({}, { message: 'Appointment date must be a valid ISO date string (YYYY-MM-DD)' })
  @IsNotEmpty({ message: 'Appointment date is required' })
  appointmentDate: string;

  @IsString()
  @IsOptional()
  notes?: string;
}
