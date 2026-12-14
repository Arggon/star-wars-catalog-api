import { plainToInstance, Transform } from 'class-transformer';
import {
  IsBoolean,
  IsEmail,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUrl,
  Max,
  Min,
  MinLength,
  validateSync,
} from 'class-validator';

export enum NodeEnv {
  DEVELOPMENT = 'development',
  PRODUCTION = 'production',
  TEST = 'test',
}

const toBoolean = ({ value }: { value: unknown }): boolean => {
  if (typeof value === 'boolean') return value;
  if (typeof value === 'string') {
    return value.toLowerCase() === 'true' || value === '1';
  }
  return false;
};

export class EnvironmentVariables {
  @IsEnum(NodeEnv)
  @IsOptional()
  NODE_ENV: NodeEnv = NodeEnv.DEVELOPMENT;

  @Transform(({ value }) => Number(value))
  @IsInt()
  @Min(1)
  @Max(65535)
  @IsOptional()
  PORT = 3000;

  @IsString()
  @IsOptional()
  DATABASE_URL?: string;

  @Transform(toBoolean)
  @IsBoolean()
  @IsOptional()
  DATABASE_SSL = false;

  @Transform(toBoolean)
  @IsBoolean()
  @IsOptional()
  DATABASE_SYNCHRONIZE = false;

  @IsString()
  @IsOptional()
  POSTGRES_HOST = 'localhost';

  @Transform(({ value }) => Number(value))
  @IsInt()
  @Min(1)
  @Max(65535)
  @IsOptional()
  POSTGRES_PORT = 5432;

  @IsString()
  @IsOptional()
  POSTGRES_USER = 'starwars';

  @IsString()
  @IsOptional()
  POSTGRES_PASSWORD = 'starwars';

  @IsString()
  @IsOptional()
  POSTGRES_DB = 'starwars_catalog';

  @IsString()
  @MinLength(16)
  JWT_SECRET!: string;

  @IsString()
  @IsOptional()
  JWT_EXPIRES_IN = '1h';

  @IsEmail()
  @IsOptional()
  ADMIN_EMAIL?: string;

  @IsString()
  @MinLength(8)
  @IsOptional()
  ADMIN_PASSWORD?: string;

  @IsString()
  @IsOptional()
  ADMIN_NAME = 'Grand Moff Admin';

  @IsUrl({ require_tld: false })
  @IsOptional()
  SWAPI_BASE_URL = 'https://www.swapi.tech/api/v2';

  @IsString()
  @IsOptional()
  SWAPI_SYNC_CRON = '0 0 */6 * * *';

  @Transform(toBoolean)
  @IsBoolean()
  @IsOptional()
  SWAPI_SYNC_ON_STARTUP = false;
}

export function validateEnv(config: Record<string, unknown>): EnvironmentVariables {
  const validated = plainToInstance(EnvironmentVariables, config, {
    enableImplicitConversion: false,
  });

  const errors = validateSync(validated, { skipMissingProperties: false });

  if (errors.length > 0) {
    const details = errors
      .map((err) => `${err.property}: ${Object.values(err.constraints ?? {}).join(', ')}`)
      .join('; ');
    throw new Error(`Invalid environment configuration: ${details}`);
  }

  return validated;
}
