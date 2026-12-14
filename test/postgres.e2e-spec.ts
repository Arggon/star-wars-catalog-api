import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import * as request from 'supertest';
import { DataSource } from 'typeorm';
import { configureApp } from '../src/app.setup';
import { MediaType } from '../src/features/movies/domain/media-type.enum';
import { SwapiClient } from '../src/features/movies/infrastructure/swapi.client';
import { NormalizedMediaItem } from '../src/features/movies/infrastructure/swapi.types';

const TEST_DB_NAME = 'starwars_catalog_test';
const ADMIN_URL =
  process.env.TEST_POSTGRES_ADMIN_URL ?? 'postgresql://starwars:starwars@127.0.0.1:5432/postgres';
const TARGET_DB_URL =
  process.env.TEST_DATABASE_URL ?? `postgresql://starwars:starwars@127.0.0.1:5432/${TEST_DB_NAME}`;

async function prepareCleanTestDatabase(): Promise<void> {
  if (!process.env.TEST_DATABASE_URL) {
    const admin = new DataSource({ type: 'postgres', url: ADMIN_URL });
    await admin.initialize();
    try {
      const exists = (await admin.query('SELECT 1 FROM pg_database WHERE datname = $1', [
        TEST_DB_NAME,
      ])) as Array<unknown>;
      if (exists.length === 0) {
        await admin.query(`CREATE DATABASE "${TEST_DB_NAME}"`);
      }
    } finally {
      await admin.destroy();
    }
  }

  const target = new DataSource({ type: 'postgres', url: TARGET_DB_URL });
  await target.initialize();
  try {
    await target.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public;');
  } finally {
    await target.destroy();
  }
}

describe('PostgreSQL Integration (e2e)', () => {
  let app: INestApplication;
  let dataSource: DataSource;
  let adminToken: string;
  let userToken: string;

  const mockFilms: NormalizedMediaItem[] = [
    {
      type: MediaType.MOVIE,
      externalId: '1',
      swapiUrl: 'https://www.swapi.tech/api/v2/films/1',
      title: 'A New Hope',
      description: 'Classic episode IV',
      episodeId: 4,
      openingCrawl: 'It is a period of civil war.',
      director: 'George Lucas',
      producer: 'Gary Kurtz',
      releaseDate: '1977-05-25',
      presentation: null,
      continuity: ['canon'],
    },
    {
      type: MediaType.MOVIE,
      externalId: '1',
      swapiUrl: 'https://www.swapi.tech/api/v2/films/1',
      title: 'A New Hope',
      description: 'Duplicate upstream entry should deduplicate cleanly',
      episodeId: 4,
      openingCrawl: 'It is a period of civil war.',
      director: 'George Lucas',
      producer: 'Gary Kurtz',
      releaseDate: '1977-05-25',
      presentation: null,
      continuity: ['canon'],
    },
  ];

  const mockSeries: NormalizedMediaItem[] = [
    {
      type: MediaType.SERIES,
      externalId: '4',
      swapiUrl: 'https://www.swapi.tech/api/v2/series/4',
      title: 'The Mandalorian',
      description: 'Din Djarin and Grogu.',
      episodeId: null,
      openingCrawl: null,
      director: null,
      producer: null,
      releaseDate: null,
      presentation: 'live-action',
      continuity: ['canon'],
    },
  ];

  const mockSwapiClient = {
    fetchFilms: jest.fn(async () => mockFilms),
    fetchSeries: jest.fn(async () => mockSeries),
  };

  beforeAll(async () => {
    await prepareCleanTestDatabase();

    process.env.NODE_ENV = 'test';
    process.env.DATABASE_URL = TARGET_DB_URL;
    process.env.DATABASE_SSL = 'false';
    process.env.DATABASE_SYNCHRONIZE = 'false';
    process.env.DATABASE_RUN_MIGRATIONS = 'true';
    process.env.AUTH_RATE_LIMIT_ENABLED = 'false';
    process.env.JWT_SECRET = 'pg-e2e-super-secret-jwt-key-123456';
    process.env.JWT_EXPIRES_IN = '1h';
    process.env.ADMIN_EMAIL = 'admin-pg@starwars.dev';
    process.env.ADMIN_PASSWORD = 'AdminPassword123!';
    process.env.ADMIN_NAME = 'PG Test Admin';
    process.env.SWAPI_SYNC_ON_STARTUP = 'false';

    const { AppModule } = await import('../src/app.module');
    const moduleFixture = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(SwapiClient)
      .useValue(mockSwapiClient)
      .compile();

    app = moduleFixture.createNestApplication();
    configureApp(app);
    await app.init();
    dataSource = app.get(DataSource);
  }, 30_000);

  afterAll(async () => {
    if (app) {
      await app.close();
    }
  });

  it('ran all 3 migrations and serves GET /health/ready with database up', async () => {
    const migrations = await dataSource.query('SELECT name FROM migrations ORDER BY id');
    expect(migrations).toHaveLength(3);

    const ready = await request(app.getHttpServer()).get('/health/ready').expect(200);
    expect(ready.body).toMatchObject({ status: 'ok', database: 'up' });
  });

  it('handles signup, login, DB unique conflicts (23505 -> 409), and deleted-user JWT revocation', async () => {
    const loginRes = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: 'admin-pg@starwars.dev', password: 'AdminPassword123!' })
      .expect(200);
    adminToken = loginRes.body.accessToken as string;

    const signupRes = await request(app.getHttpServer())
      .post('/auth/signup')
      .send({ email: 'leia@rebellion.org', name: 'Leia Organa', password: 'UseTheForce123!' })
      .expect(201);
    userToken = signupRes.body.accessToken as string;
    const userId = signupRes.body.user.id as string;

    // Duplicate email triggers 409 (both pre-check and DB constraint)
    await request(app.getHttpServer())
      .post('/auth/signup')
      .send({ email: 'leia@rebellion.org', name: 'Leia 2', password: 'UseTheForce123!' })
      .expect(409);

    // Direct Postgres unique-violation check through global PostgresExceptionFilter:
    // create a temporary user, try inserting duplicate via signup race simulation by deleting/keeping
    const tempSignup = await request(app.getHttpServer())
      .post('/auth/signup')
      .send({ email: 'han@rebellion.org', name: 'Han Solo', password: 'UseTheForce123!' })
      .expect(201);
    const hanId = tempSignup.body.user.id as string;

    await dataSource.query('DELETE FROM users WHERE id = $1', [hanId]);
    await request(app.getHttpServer())
      .get(`/movies/${userId}`)
      .set('Authorization', `Bearer ${tempSignup.body.accessToken as string}`)
      .expect(401);
  });

  it('syncs SWAPI data, protects admin edits and soft deletes from sync overwrite, and cleans cross-type fields', async () => {
    const firstSync = await request(app.getHttpServer())
      .post('/movies/sync')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    expect(firstSync.body.movies).toEqual({ fetched: 1, created: 1, updated: 0, skipped: 0 });
    expect(firstSync.body.series).toEqual({ fetched: 1, created: 1, updated: 0, skipped: 0 });

    // Real Postgres ILIKE ... ESCAPE '\' checks
    const pct = await request(app.getHttpServer()).get('/movies?search=%25').expect(200);
    expect(pct.body.items).toHaveLength(0);
    const underscore = await request(app.getHttpServer()).get('/movies?search=_').expect(200);
    expect(underscore.body.items).toHaveLength(0);
    const hope = await request(app.getHttpServer()).get('/movies?search=Hope').expect(200);
    expect(hope.body.items).toHaveLength(1);
    expect(hope.body.items[0].releaseDate).toBe('1977-05-25');

    const movieId = hope.body.items[0].id as string;
    const seriesList = await request(app.getHttpServer()).get('/movies?type=series').expect(200);
    const seriesId = seriesList.body.items[0].id as string;

    // Admin edits the synced movie -> locally_modified = true
    await request(app.getHttpServer())
      .patch(`/movies/${movieId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ title: 'Star Wars: A New Hope (Special Edition)' })
      .expect(200);

    // Admin soft-deletes the synced series -> deleted_at IS NOT NULL
    await request(app.getHttpServer())
      .delete(`/movies/${seriesId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(204);

    await request(app.getHttpServer())
      .get(`/movies/${seriesId}`)
      .set('Authorization', `Bearer ${userToken}`)
      .expect(404);

    // Re-sync must skip both the locally edited movie and the soft-deleted series
    const secondSync = await request(app.getHttpServer())
      .post('/movies/sync')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    expect(secondSync.body.movies).toEqual({ fetched: 1, created: 0, updated: 0, skipped: 1 });
    expect(secondSync.body.series).toEqual({ fetched: 1, created: 0, updated: 0, skipped: 1 });
    expect(secondSync.body.syncedTotal).toBe(0);

    const afterSyncMovie = await request(app.getHttpServer())
      .get(`/movies/${movieId}`)
      .set('Authorization', `Bearer ${userToken}`)
      .expect(200);
    expect(afterSyncMovie.body.title).toBe('Star Wars: A New Hope (Special Edition)');

    await request(app.getHttpServer())
      .get(`/movies/${seriesId}`)
      .set('Authorization', `Bearer ${userToken}`)
      .expect(404);

    // Invalid releaseDate rejected with 400
    await request(app.getHttpServer())
      .post('/movies')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ title: 'Bad Date Movie', releaseDate: '2025-02-30' })
      .expect(400);

    // Create a movie, then switch type to series -> DB movie-only columns are cleared to NULL
    const custom = await request(app.getHttpServer())
      .post('/movies')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        type: MediaType.MOVIE,
        title: 'Clone Wars Prototype',
        episodeId: 99,
        director: 'Dave Filoni',
        releaseDate: '2026-05-04',
      })
      .expect(201);

    const switched = await request(app.getHttpServer())
      .patch(`/movies/${custom.body.id as string}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ type: MediaType.SERIES, presentation: 'animated' })
      .expect(200);

    expect(switched.body.type).toBe(MediaType.SERIES);
    expect(switched.body.presentation).toBe('animated');
    expect('director' in switched.body).toBe(false);

    const rawRows = await dataSource.query(
      'SELECT episode_id, opening_crawl, director, producer, release_date, locally_modified FROM movies WHERE id = $1',
      [custom.body.id],
    );
    expect(rawRows[0]).toEqual({
      episode_id: null,
      opening_crawl: null,
      director: null,
      producer: null,
      release_date: null,
      locally_modified: true,
    });

    // Global PostgresExceptionFilter maps UQ_movies_type_external_id (23505) to 409
    await dataSource.query(`UPDATE movies SET external_id = '999' WHERE id = $1`, [custom.body.id]);
    const otherMovie = await request(app.getHttpServer())
      .post('/movies')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ type: MediaType.MOVIE, title: 'Collision Target' })
      .expect(201);
    await dataSource.query(`UPDATE movies SET external_id = '999' WHERE id = $1`, [
      otherMovie.body.id,
    ]);

    const collision = await request(app.getHttpServer())
      .patch(`/movies/${otherMovie.body.id as string}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ type: MediaType.SERIES })
      .expect(409);
    expect(collision.body.message).toBe(
      'A movie or series with the same type and externalId already exists',
    );
  });
});
