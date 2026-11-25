import {
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  Max,
  Min,
} from 'class-validator';

export class CreateScheduleDto {
  @IsInt({ message: 'Day of week must be an integer between 0 (Sunday) and 6 (Saturday)' })
  @Min(0)
  @Max(6)
  dayOfWeek: number;

  @IsString()
  @Matches(/^([01]\d|2[0-3]):([0-5]\d)$/, { message: 'Start time must be formatted as HH:mm (24h)' })
  @IsNotEmpty({ message: 'Start time is required' })
  startTime: string;

  @IsString()
  @Matches(/^([01]\d|2[0-3]):([0-5]\d)$/, { message: 'End time must be formatted as HH:mm (24h)' })
  @IsNotEmpty({ message: 'End time is required' })
  endTime: string;

  @IsInt()
  @Min(5)
  @Max(120)
  @IsOptional()
  slotDurationMinutes?: number;

  @IsInt()
  @Min(1)
  @IsOptional()
  maxAppointments?: number;
}
