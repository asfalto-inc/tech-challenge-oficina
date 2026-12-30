import { ApiProperty } from '@nestjs/swagger';
import { IsString, MaxLength, MinLength } from 'class-validator';

export class SetPasswordDto {
  @ApiProperty({ minLength: 8, maxLength: 128, example: 'strong-password-123' })
  @IsString()
  @MinLength(8)
  @MaxLength(128)
  password: string;
}
