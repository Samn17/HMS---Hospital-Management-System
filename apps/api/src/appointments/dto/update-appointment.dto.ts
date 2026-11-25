import {
  IsDateString,
  IsEnum,
  IsOptional,
  IsString,
} from 'class-validator';
import { AppointmentStatus } from '@hms/shared';

export class UpdateAppointmentDto {
  @IsEnum(AppointmentStatus, { message: 'Invalid appointment status' })
  @IsOptional()
  status?: AppointmentStatus;

  @IsDateString({}, { message: 'Rescheduled date must be a valid ISO date string' })
  @IsOptional()
  appointmentDate?: string;

  @IsString()
  @IsOptional()
  notes?: string;

  @IsString()
  @IsOptional()
  cancellationReason?: string;
}
