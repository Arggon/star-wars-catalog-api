import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsString, MaxLength, MinLength } from 'class-validator';
import { Role } from '../../../../shared/security/roles.enum';

export class SignupDto {
  @ApiProperty({ example: 'luke@rebellion.org' })
  @IsEmail()
  @MaxLength(255)
  email!: string;

  @ApiProperty({ example: 'Luke Skywalker', minLength: 2, maxLength: 120 })
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  name!: string;

  @ApiProperty({ example: 'UseTheForce123!', minLength: 8, maxLength: 72 })
  @IsString()
  @MinLength(8)
  @MaxLength(72)
  password!: string;
}

export class AuthUserDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: 'luke@rebellion.org' })
  email!: string;

  @ApiProperty({ example: 'Luke Skywalker' })
  name!: string;

  @ApiProperty({ enum: Role, example: Role.USER })
  role!: Role;
}

export class AuthResponseDto {
  @ApiProperty({ description: 'Signed JWT bearer access token' })
  accessToken!: string;

  @ApiProperty({ type: AuthUserDto })
  user!: AuthUserDto;
}
