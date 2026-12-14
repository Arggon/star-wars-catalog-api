import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsEmail,
  IsString,
  MaxLength,
  MinLength,
  registerDecorator,
  ValidationOptions,
} from 'class-validator';
import { Role } from '../../../../shared/security/roles.enum';

const trimString = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

function MaxBytes(max: number, options?: ValidationOptions) {
  return (target: object, propertyName: string) => {
    registerDecorator({
      name: 'maxBytes',
      target: target.constructor,
      propertyName,
      options: {
        message: `${propertyName} must not exceed ${max} bytes (UTF-8)`,
        ...options,
      },
      validator: {
        validate: (value: unknown) =>
          typeof value === 'string' && Buffer.byteLength(value, 'utf8') <= max,
      },
    });
  };
}

export class SignupDto {
  @ApiProperty({ example: 'luke@rebellion.org', maxLength: 255 })
  @Transform(trimString)
  @IsEmail()
  @MaxLength(255)
  email!: string;

  @ApiProperty({ example: 'Luke Skywalker', minLength: 2, maxLength: 120 })
  @Transform(trimString)
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  name!: string;

  @ApiProperty({ example: 'UseTheForce123!', minLength: 8, maxLength: 72 })
  @IsString()
  @MinLength(8)
  @MaxLength(72)
  @MaxBytes(72)
  password!: string;
}

export class AuthUserDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: 'luke@rebellion.org', maxLength: 255 })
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
