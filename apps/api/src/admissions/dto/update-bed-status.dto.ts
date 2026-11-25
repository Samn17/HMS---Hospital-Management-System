import { IsString, IsNotEmpty, IsIn } from 'class-validator';

export class UpdateBedStatusDto {
  @IsString()
  @IsNotEmpty()
  @IsIn(['AVAILABLE', 'OCCUPIED', 'CLEANING'])
  status: 'AVAILABLE' | 'OCCUPIED' | 'CLEANING';
}
