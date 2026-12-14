import 'dotenv/config';
import { DataSource } from 'typeorm';
import { resolveDatabaseSsl } from '../shared/config/database.config';
import { UserEntity } from '../features/auth/domain/user.entity';
import { MovieEntity } from '../features/movies/domain/movie.entity';
import { InitialSchema1734180000000 } from './migrations/1734180000000-InitialSchema';
import { DropUnusedMediaColumns1734190000000 } from './migrations/1734190000000-DropUnusedMediaColumns';
import { HardenMoviesOwnershipAndReleaseDate1734200000000 } from './migrations/1734200000000-HardenMoviesOwnershipAndReleaseDate';

const sslFlag = (process.env.DATABASE_SSL ?? '').toLowerCase() === 'true';
const rejectUnauthorized =
  (process.env.DATABASE_SSL_REJECT_UNAUTHORIZED ?? 'true').toLowerCase() !== 'false';

export default new DataSource({
  type: 'postgres',
  ...(process.env.DATABASE_URL
    ? { url: process.env.DATABASE_URL }
    : {
        host: process.env.POSTGRES_HOST ?? 'localhost',
        port: Number(process.env.POSTGRES_PORT ?? 5432),
        username: process.env.POSTGRES_USER ?? 'starwars',
        password: process.env.POSTGRES_PASSWORD ?? 'starwars',
        database: process.env.POSTGRES_DB ?? 'starwars_catalog',
      }),
  entities: [UserEntity, MovieEntity],
  migrations: [
    InitialSchema1734180000000,
    DropUnusedMediaColumns1734190000000,
    HardenMoviesOwnershipAndReleaseDate1734200000000,
  ],
  ssl: resolveDatabaseSsl(process.env.DATABASE_URL, sslFlag, rejectUnauthorized),
});
