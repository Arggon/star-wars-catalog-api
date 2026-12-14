import { ConfigService } from '@nestjs/config';
import { TypeOrmModuleOptions } from '@nestjs/typeorm';
import { UserEntity } from '../../features/auth/domain/user.entity';
import { MovieEntity } from '../../features/movies/domain/movie.entity';
import { InitialSchema1734180000000 } from '../../database/migrations/1734180000000-InitialSchema';
import { DropUnusedMediaColumns1734190000000 } from '../../database/migrations/1734190000000-DropUnusedMediaColumns';

export function buildDatabaseConfig(config: ConfigService): TypeOrmModuleOptions {
  const databaseUrl = config.get<string>('DATABASE_URL');
  const sslEnabled =
    config.get<boolean>('DATABASE_SSL', false) ||
    Boolean(databaseUrl && /sslmode=(require|verify-ca|verify-full)/i.test(databaseUrl));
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
    migrations: [InitialSchema1734180000000, DropUnusedMediaColumns1734190000000],
    migrationsRun: !synchronize && nodeEnv !== 'test',
    synchronize,
    ssl: sslEnabled ? { rejectUnauthorized: false } : false,
    logging: nodeEnv === 'development' ? ['error', 'warn'] : ['error'],
  };
}
