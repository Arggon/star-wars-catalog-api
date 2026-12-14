import { plainToInstance, Transform } from 'class-transformer';
import {
  IsBoolean,
  IsEmail,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUrl,
  Matches,
  Max,
  Min,
  MinLength,
  validateSync,
} from 'class-validator';
import { validateCronExpression } from 'cron';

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

const toBooleanWithDefault =
  (defaultValue: boolean) =>
  ({ value }: { value: unknown }): boolean =>
    value === undefined || value === '' ? defaultValue : toBoolean({ value });

const toOptionalInt =
  (defaultValue: number) =>
  ({ value }: { value: unknown }): number =>
    value === undefined || value === '' ? defaultValue : Number(value);

const PLACEHOLDER_JWT_SECRET = 'replace-with-a-strong-secret-at-least-32-chars';

export class EnvironmentVariables {
  @IsEnum(NodeEnv)
  @IsOptional()
  NODE_ENV: NodeEnv = NodeEnv.DEVELOPMENT;

  @Transform(toOptionalInt(3000))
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

  @Transform(toBooleanWithDefault(true))
  @IsBoolean()
  @IsOptional()
  DATABASE_SSL_REJECT_UNAUTHORIZED = true;

  @Transform(toBoolean)
  @IsBoolean()
  @IsOptional()
  DATABASE_SYNCHRONIZE = false;

  @Transform(({ value }) =>
    value === undefined || value === '' ? undefined : toBoolean({ value }),
  )
  @IsBoolean()
  @IsOptional()
  DATABASE_RUN_MIGRATIONS?: boolean;

  @IsString()
  @IsOptional()
  CORS_ORIGINS?: string;

  @Transform(({ value }) =>
    value === undefined || value === '' ? undefined : toBoolean({ value }),
  )
  @IsBoolean()
  @IsOptional()
  AUTH_RATE_LIMIT_ENABLED?: boolean;

  @Transform(({ value }) => (value === undefined || value === '' ? undefined : Number(value)))
  @IsInt()
  @Min(0)
  @Max(10)
  @IsOptional()
  TRUST_PROXY_HOPS?: number;

  @IsString()
  @IsOptional()
  POSTGRES_HOST = 'localhost';

  @Transform(toOptionalInt(5432))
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

  @Matches(/^[1-9]\d*(ms|s|m|h|d|w|y)?$/i, {
    message: 'JWT_EXPIRES_IN must be a positive duration such as 3600, 15m, 1h or 7d',
  })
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
  const extraErrors: string[] = [];

  const cron = validated.SWAPI_SYNC_CRON;
  if (typeof cron === 'string' && !validateCronExpression(cron).valid) {
    extraErrors.push(`SWAPI_SYNC_CRON: "${cron}" is not a valid cron expression`);
  }

  if (validated.NODE_ENV === NodeEnv.PRODUCTION) {
    if (validated.JWT_SECRET === PLACEHOLDER_JWT_SECRET) {
      extraErrors.push('JWT_SECRET: placeholder value is not allowed in production');
    }
    if (validated.DATABASE_SYNCHRONIZE) {
      extraErrors.push('DATABASE_SYNCHRONIZE: must be false in production');
    }
  }

  if (errors.length > 0 || extraErrors.length > 0) {
    const details = [
      ...errors.map((err) => `${err.property}: ${Object.values(err.constraints ?? {}).join(', ')}`),
      ...extraErrors,
    ].join('; ');
    throw new Error(`Invalid environment configuration: ${details}`);
  }

  return validated;
}
