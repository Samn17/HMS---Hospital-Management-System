import { IsString, IsNotEmpty, IsOptional } from 'class-validator';

export class TransferBedDto {
  @IsString()
  @IsNotEmpty()
  newBedId: string;

  @IsString()
  @IsOptional()
  reason?: string;
}
