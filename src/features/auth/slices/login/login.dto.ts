import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsString, MinLength } from 'class-validator';

export class LoginDto {
  @ApiProperty({ example: 'luke@rebellion.org' })
  @IsEmail()
  email!: string;

  @ApiProperty({ example: 'UseTheForce123!' })
  @IsString()
  @MinLength(1)
  password!: string;
}
