import { ConfigService } from '@nestjs/config';
import { TypeOrmModuleOptions } from '@nestjs/typeorm';
import { UserEntity } from '../../features/auth/domain/user.entity';
import { MovieEntity } from '../../features/movies/domain/movie.entity';
import { InitialSchema1734180000000 } from '../../database/migrations/1734180000000-InitialSchema';
import { DropUnusedMediaColumns1734190000000 } from '../../database/migrations/1734190000000-DropUnusedMediaColumns';
import { HardenMoviesOwnershipAndReleaseDate1734200000000 } from '../../database/migrations/1734200000000-HardenMoviesOwnershipAndReleaseDate';

export function resolveDatabaseSsl(
  databaseUrl: string | undefined,
  sslFlag: boolean,
  rejectUnauthorized = true,
): false | { rejectUnauthorized: boolean } {
  const enabled =
    sslFlag || Boolean(databaseUrl && /sslmode=(require|verify-ca|verify-full)/i.test(databaseUrl));
  return enabled ? { rejectUnauthorized } : false;
}

export function buildDatabaseConfig(config: ConfigService): TypeOrmModuleOptions {
  const databaseUrl = config.get<string>('DATABASE_URL');
  const synchronize = config.get<boolean>('DATABASE_SYNCHRONIZE', false);
  const nodeEnv = config.get<string>('NODE_ENV', 'development');

  const connection = databaseUrl
    ? { url: databaseUrl }
    : {
        host: config.get<string>('POSTGRES_HOST', 'localhost'),
        port: config.get<number>('POSTGRES_PORT', 5432),
        username: config.get<string>('POSTGRES_USER', 'starwars'),
        password: config.get<string>('POSTGRES_PASSWORD', 'starwars'),
        database: config.get<string>('POSTGRES_DB', 'starwars_catalog'),
      };

  return {
    type: 'postgres',
    ...connection,
    entities: [UserEntity, MovieEntity],
    migrations: [
      InitialSchema1734180000000,
      DropUnusedMediaColumns1734190000000,
      HardenMoviesOwnershipAndReleaseDate1734200000000,
    ],
    migrationsRun: false,
    synchronize,
    ssl: resolveDatabaseSsl(
      databaseUrl,
      config.get<boolean>('DATABASE_SSL', false),
      config.get<boolean>('DATABASE_SSL_REJECT_UNAUTHORIZED', true),
    ),
    logging: nodeEnv === 'development' ? ['error', 'warn'] : ['error'],
  };
}
