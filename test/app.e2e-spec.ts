import { INestApplication } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ScheduleModule } from '@nestjs/schedule';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { randomUUID } from 'crypto';
import * as request from 'supertest';
import { AuthModule } from '../src/features/auth/auth.module';
import { UserEntity } from '../src/features/auth/domain/user.entity';
import { MediaType } from '../src/features/movies/domain/media-type.enum';
import { MovieEntity } from '../src/features/movies/domain/movie.entity';
import { SwapiClient } from '../src/features/movies/infrastructure/swapi.client';
import { MoviesModule } from '../src/features/movies/movies.module';
import { configureApp } from '../src/app.setup';
import { MediatorModule } from '../src/shared/cqrs/mediator.module';
import { HealthController } from '../src/shared/http/health.controller';
import { Role } from '../src/shared/security/roles.enum';

describe('Star Wars Catalog API (e2e)', () => {
  let app: INestApplication;
  const usersStore = new Map<string, UserEntity>();
  const moviesStore = new Map<string, MovieEntity>();

  const mockUsersRepo = {
    findOne: jest.fn(async ({ where }: { where: { email?: string; id?: string } }) => {
      for (const user of usersStore.values()) {
        if (where.email && user.email === where.email) return { ...user };
        if (where.id && user.id === where.id) return { ...user };
      }
      return null;
    }),
    create: jest.fn((data: Partial<UserEntity>): UserEntity => ({
      id: randomUUID(),
      email: '',
      name: '',
      passwordHash: '',
      role: Role.USER,
      createdAt: new Date(),
      updatedAt: new Date(),
      ...data,
    })),
    save: jest.fn(async (user: UserEntity) => {
      const saved = { ...user, id: user.id ?? randomUUID(), updatedAt: new Date() };
      usersStore.set(saved.id, saved);
      return { ...saved };
    }),
    createQueryBuilder: jest.fn(() => {
      let targetEmail = '';
      return {
        addSelect: jest.fn().mockReturnThis(),
        where: jest.fn((_sql: string, params: { email: string }) => {
          targetEmail = params.email;
          return {
            getOne: jest.fn(async () => {
              for (const user of usersStore.values()) {
                if (user.email === targetEmail) return { ...user };
              }
              return null;
            }),
          };
        }),
      };
    }),
  };

  const mockMoviesRepo = {
    findOne: jest.fn(async ({ where }: { where: { id: string } }) => {
      const found = moviesStore.get(where.id);
      return found && !found.deletedAt ? { ...found } : null;
    }),
    find: jest.fn(async (opts?: { withDeleted?: boolean }) => {
      const list = Array.from(moviesStore.values());
      return opts?.withDeleted ? list : list.filter((m) => !m.deletedAt);
    }),
    create: jest.fn((data: Partial<MovieEntity>) => ({
      id: randomUUID(),
      createdAt: new Date(),
      updatedAt: new Date(),
      locallyModified: false,
      deletedAt: null,
      ...data,
    })),
    save: jest.fn(async (movie: MovieEntity) => {
      const saved = { ...movie, id: movie.id ?? randomUUID(), updatedAt: new Date() };
      moviesStore.set(saved.id, saved);
      return { ...saved };
    }),
    softDelete: jest.fn(async ({ id }: { id: string }) => {
      const found = moviesStore.get(id);
      if (!found || found.deletedAt) return { affected: 0 };
      found.deletedAt = new Date();
      return { affected: 1 };
    }),
    upsert: jest.fn(async (items: Partial<MovieEntity>[]) => {
      for (const item of items) {
        const existing = Array.from(moviesStore.values()).find(
          (m) => m.type === item.type && m.externalId === item.externalId,
        );
        const id = existing?.id ?? randomUUID();
        moviesStore.set(id, {
          ...(existing ?? { createdAt: new Date(), locallyModified: false, deletedAt: null }),
          ...item,
          id,
          updatedAt: new Date(),
        } as MovieEntity);
      }
    }),
    createQueryBuilder: jest.fn(() => {
      let filterType: MediaType | undefined;
      let searchTerm: string | undefined;
      let skipCount = 0;
      let takeCount = 10;

      const qb: Record<string, jest.Mock> = {
        andWhere: jest.fn((_sql: string, params: { type?: MediaType; search?: string }) => {
          if (params.type) filterType = params.type;
          if (params.search) searchTerm = params.search.replace(/%/g, '').toLowerCase();
          return qb;
        }),
        orderBy: jest.fn().mockReturnThis(),
        addOrderBy: jest.fn().mockReturnThis(),
        skip: jest.fn((n: number) => {
          skipCount = n;
          return qb;
        }),
        take: jest.fn((n: number) => {
          takeCount = n;
          return qb;
        }),
        getManyAndCount: jest.fn(async () => {
          let list = Array.from(moviesStore.values()).filter((m) => !m.deletedAt);
          if (filterType) list = list.filter((m) => m.type === filterType);
          if (searchTerm) list = list.filter((m) => m.title.toLowerCase().includes(searchTerm!));
          return [list.slice(skipCount, skipCount + takeCount), list.length];
        }),
      };

      return qb;
    }),
  };

  const mockSwapiClient = {
    fetchFilms: jest.fn(async () => [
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
    ]),
    fetchSeries: jest.fn(async () => [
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
    ]),
  };

  beforeAll(async () => {
    process.env.NODE_ENV = 'test';
    process.env.JWT_SECRET = 'super-secret-e2e-jwt-key-for-tests-12345';
    process.env.JWT_EXPIRES_IN = '1h';
    process.env.ADMIN_EMAIL = 'admin@starwars.dev';
    process.env.ADMIN_PASSWORD = 'AdminPassword123!';

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({ isGlobal: true }),
        ScheduleModule.forRoot(),
        MediatorModule,
        AuthModule,
        MoviesModule,
      ],
      controllers: [HealthController],
    })
      .overrideProvider(getRepositoryToken(UserEntity))
      .useValue(mockUsersRepo)
      .overrideProvider(getRepositoryToken(MovieEntity))
      .useValue(mockMoviesRepo)
      .overrideProvider(SwapiClient)
      .useValue(mockSwapiClient)
      .compile();

    app = moduleFixture.createNestApplication();
    configureApp(app);
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('serves health check and OpenAPI Swagger spec', async () => {
    await request(app.getHttpServer()).get('/health').expect(200);
    const docs = await request(app.getHttpServer()).get('/docs-json').expect(200);
    expect(docs.body.openapi).toBeDefined();
    expect(docs.body.paths['/movies/sync']).toBeDefined();
    expect(docs.body.components.securitySchemes.jwt).toBeDefined();
  });

  it('emits valid scalar OpenAPI schemas without Object placeholders', async () => {
    const docs = await request(app.getHttpServer()).get('/docs-json').expect(200);

    expect(docs.body.components.schemas.Object).toBeUndefined();

    const listParams = docs.body.paths['/movies'].get.parameters as Array<{
      name: string;
      schema: { type?: string; allOf?: unknown[] };
    }>;
    const byName = new Map(listParams.map((param) => [param.name, param.schema]));

    expect(byName.get('type')?.type).toBe('string');
    expect(byName.get('search')?.type).toBe('string');
    expect(byName.get('page')?.type).toBe('integer');
    expect(byName.get('page')?.allOf).toBeUndefined();
    expect(byName.get('limit')?.type).toBe('integer');
    expect(byName.get('limit')?.allOf).toBeUndefined();

    const deadFields = ['creators', 'firstAirDate', 'lastAirDate'];
    const movieProps = docs.body.components.schemas.MovieResponseDto.properties as Record<
      string,
      { type?: string }
    >;
    const listItemProps = docs.body.components.schemas.MovieListItemDto.properties as Record<
      string,
      { type?: string }
    >;

    for (const [propName, schema] of Object.entries(movieProps)) {
      expect({ propName, type: schema.type }).not.toEqual({ propName, type: 'object' });
    }
    for (const [propName, schema] of Object.entries(listItemProps)) {
      expect({ propName, type: schema.type }).not.toEqual({ propName, type: 'object' });
    }
    for (const dead of deadFields) {
      expect(movieProps[dead]).toBeUndefined();
      expect(listItemProps[dead]).toBeUndefined();
    }
    expect(movieProps.openingCrawl).toBeDefined();
    expect(listItemProps.openingCrawl).toBeUndefined();
  });

  it('enforces full auth, RBAC, CRUD, and SWAPI v2 sync flow', async () => {
    const signupRes = await request(app.getHttpServer())
      .post('/auth/signup')
      .send({
        email: 'luke@rebellion.org',
        name: 'Luke Skywalker',
        password: 'UseTheForce123!',
      })
      .expect(201);

    const userToken = signupRes.body.accessToken as string;
    expect(signupRes.body.user.role).toBe(Role.USER);

    await request(app.getHttpServer())
      .post('/auth/signup')
      .send({
        email: 'luke@rebellion.org',
        name: 'Luke Clone',
        password: 'UseTheForce123!',
      })
      .expect(409);

    const adminLoginRes = await request(app.getHttpServer())
      .post('/auth/login')
      .send({
        email: 'admin@starwars.dev',
        password: 'AdminPassword123!',
      })
      .expect(200);

    const adminToken = adminLoginRes.body.accessToken as string;
    expect(adminLoginRes.body.user.role).toBe(Role.ADMIN);

    await request(app.getHttpServer())
      .post('/movies/sync')
      .set('Authorization', `Bearer ${userToken}`)
      .expect(403);

    await request(app.getHttpServer())
      .post('/movies')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ title: 'Unauthorized Movie' })
      .expect(403);

    const syncRes = await request(app.getHttpServer())
      .post('/movies/sync')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    expect(syncRes.body.syncedTotal).toBe(2);

    const expectCleanRecord = (record: Record<string, unknown>) => {
      for (const [key, value] of Object.entries(record)) {
        expect({ key, value }).not.toEqual({ key, value: null });
      }
      expect('creators' in record).toBe(false);
      expect('firstAirDate' in record).toBe(false);
      expect('lastAirDate' in record).toBe(false);
    };

    const listRes = await request(app.getHttpServer()).get('/movies').expect(200);
    expect(listRes.body.items).toHaveLength(2);
    for (const item of listRes.body.items as Record<string, unknown>[]) {
      expectCleanRecord(item);
      expect('openingCrawl' in item).toBe(false);
    }

    const movieListItem = (listRes.body.items as Record<string, unknown>[]).find(
      (i) => i.type === MediaType.MOVIE,
    )!;
    expect('presentation' in movieListItem).toBe(false);

    const seriesListRes = await request(app.getHttpServer()).get('/movies?type=series').expect(200);
    expect(seriesListRes.body.items).toHaveLength(1);
    const seriesListItem = seriesListRes.body.items[0] as Record<string, unknown>;
    expect(seriesListItem.title).toBe('The Mandalorian');
    expect(seriesListItem.presentation).toBe('live-action');
    expectCleanRecord(seriesListItem);
    for (const movieOnly of ['episodeId', 'openingCrawl', 'director', 'producer', 'releaseDate']) {
      expect(movieOnly in seriesListItem).toBe(false);
    }

    const syncedMovieId = movieListItem.id as string;
    const syncedSeriesId = seriesListItem.id as string;

    await request(app.getHttpServer()).get(`/movies/${syncedMovieId}`).expect(401);

    const movieDetailRes = await request(app.getHttpServer())
      .get(`/movies/${syncedMovieId}`)
      .set('Authorization', `Bearer ${userToken}`)
      .expect(200);
    expectCleanRecord(movieDetailRes.body as Record<string, unknown>);
    expect(movieDetailRes.body.openingCrawl).toBe('It is a period of civil war.');
    expect('presentation' in movieDetailRes.body).toBe(false);

    const seriesDetailRes = await request(app.getHttpServer())
      .get(`/movies/${syncedSeriesId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expectCleanRecord(seriesDetailRes.body as Record<string, unknown>);
    expect(seriesDetailRes.body.presentation).toBe('live-action');
    for (const movieOnly of ['episodeId', 'openingCrawl', 'director', 'producer', 'releaseDate']) {
      expect(movieOnly in seriesDetailRes.body).toBe(false);
    }

    const createRes = await request(app.getHttpServer())
      .post('/movies')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        type: MediaType.MOVIE,
        title: 'Heir to the Empire',
        director: 'Dave Filoni',
      })
      .expect(201);
    expectCleanRecord(createRes.body as Record<string, unknown>);
    expect('presentation' in createRes.body).toBe(false);

    const createdId = createRes.body.id as string;

    await request(app.getHttpServer())
      .patch(`/movies/${createdId}`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ title: 'Hacked' })
      .expect(403);

    const updateRes = await request(app.getHttpServer())
      .patch(`/movies/${createdId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ title: 'Star Wars: Heir to the Empire' })
      .expect(200);
    expect(updateRes.body.title).toBe('Star Wars: Heir to the Empire');
    expectCleanRecord(updateRes.body as Record<string, unknown>);

    await request(app.getHttpServer())
      .delete(`/movies/${createdId}`)
      .set('Authorization', `Bearer ${userToken}`)
      .expect(403);

    await request(app.getHttpServer())
      .delete(`/movies/${createdId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(204);

    await request(app.getHttpServer())
      .get(`/movies/${createdId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(404);
  });

  describe('security and robustness regressions', () => {
    let adminToken: string;
    let movieId: string;

    beforeAll(async () => {
      const login = await request(app.getHttpServer())
        .post('/auth/login')
        .send({ email: 'admin@starwars.dev', password: 'AdminPassword123!' })
        .expect(200);
      adminToken = login.body.accessToken as string;
      const created = await request(app.getHttpServer())
        .post('/movies')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ title: 'Regression Target' })
        .expect(201);
      movieId = created.body.id as string;
    });

    const admin = () => ({ Authorization: `Bearer ${adminToken}` });

    it('sets security headers and hides x-powered-by', async () => {
      const res = await request(app.getHttpServer()).get('/health').expect(200);
      expect(res.headers['x-content-type-options']).toBe('nosniff');
      expect(res.headers['x-frame-options']).toBe('DENY');
      expect(res.headers['referrer-policy']).toBe('no-referrer');
      expect(res.headers['x-powered-by']).toBeUndefined();
    });

    it.each([
      ['title null', { title: null }],
      ['type null', { type: null }],
      ['blank title', { title: '   ' }],
    ])('PATCH rejects %s with 400', async (_label, body) => {
      await request(app.getHttpServer())
        .patch(`/movies/${movieId}`)
        .set(admin())
        .send(body)
        .expect(400);
    });

    it.each([
      ['blank title', { title: '   ' }],
      ['type null', { title: 'X', type: null }],
      ['episodeId overflow', { title: 'X', episodeId: 9999999999 }],
    ])('POST /movies rejects %s with 400', async (_label, body) => {
      await request(app.getHttpServer()).post('/movies').set(admin()).send(body).expect(400);
    });

    it('rejects blank signup name and oversized login password', async () => {
      await request(app.getHttpServer())
        .post('/auth/signup')
        .send({ email: 'blank@test.dev', name: '   ', password: 'Password123!' })
        .expect(400);
      await request(app.getHttpServer())
        .post('/auth/login')
        .send({ email: 'admin@starwars.dev', password: 'a'.repeat(73) })
        .expect(400);
    });

    it('rejects absurd page numbers and empty page values with 400', async () => {
      await request(app.getHttpServer()).get('/movies?page=99999999999999999').expect(400);
      await request(app.getHttpServer()).get('/movies?page=').expect(400);
    });

    it('revokes tokens of deleted users immediately', async () => {
      const signup = await request(app.getHttpServer())
        .post('/auth/signup')
        .send({ email: 'ghost@test.dev', name: 'Ghost', password: 'Password123!' })
        .expect(201);
      const token = signup.body.accessToken as string;
      const userId = signup.body.user.id as string;

      await request(app.getHttpServer())
        .get(`/movies/${movieId}`)
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      usersStore.delete(userId);
      await request(app.getHttpServer())
        .get(`/movies/${movieId}`)
        .set('Authorization', `Bearer ${token}`)
        .expect(401);
    });

    it('rejects tokens signed with a different algorithm', async () => {
      const header = Buffer.from(JSON.stringify({ alg: 'none', typ: 'JWT' })).toString('base64url');
      const payload = Buffer.from(
        JSON.stringify({ sub: randomUUID(), email: 'a@b.dev', role: 'ADMIN' }),
      ).toString('base64url');
      await request(app.getHttpServer())
        .get(`/movies/${movieId}`)
        .set('Authorization', `Bearer ${header}.${payload}.`)
        .expect(401);
    });
  });

  describe('multi-hop proxy rate limiting', () => {
    let proxyApp: INestApplication;

    beforeAll(async () => {
      const moduleFixture: TestingModule = await Test.createTestingModule({
        imports: [
          ConfigModule.forRoot({
            isGlobal: true,
            ignoreEnvFile: true,
            load: [
              () => ({
                NODE_ENV: 'test',
                JWT_SECRET: 'super-secret-e2e-jwt-key-for-tests-12345',
                JWT_EXPIRES_IN: '1h',
                TRUST_PROXY_HOPS: 2,
                AUTH_RATE_LIMIT_ENABLED: true,
              }),
            ],
          }),
          ScheduleModule.forRoot(),
          MediatorModule,
          AuthModule,
        ],
      })
        .overrideProvider(getRepositoryToken(UserEntity))
        .useValue(mockUsersRepo)
        .compile();

      proxyApp = moduleFixture.createNestApplication();
      configureApp(proxyApp);
      await proxyApp.init();
    });

    afterAll(async () => {
      await proxyApp.close();
    });

    it('keys rate limit on real client IP across rotating edge proxies and ignores spoofed IPs', async () => {
      const server = proxyApp.getHttpServer();

      for (let i = 0; i < 5; i++) {
        await request(server)
          .post('/auth/login')
          .set('X-Forwarded-For', `198.51.100.77, 172.70.1.${i + 1}`)
          .send({ email: 'nope@starwars.dev', password: 'wrong' })
          .expect(401);
      }

      for (let i = 0; i < 5; i++) {
        await request(server)
          .post('/auth/login')
          .set('X-Forwarded-For', `1.2.3.${i + 1}, 198.51.100.77, 172.70.2.${i + 1}`)
          .send({ email: 'nope@starwars.dev', password: 'wrong' })
          .expect(401);
      }

      const blocked = await request(server)
        .post('/auth/login')
        .set('X-Forwarded-For', '9.9.9.9, 198.51.100.77, 172.70.3.9')
        .send({ email: 'nope@starwars.dev', password: 'wrong' })
        .expect(429);
      expect(Number(blocked.headers['retry-after'])).toBeGreaterThanOrEqual(1);

      await request(server)
        .post('/auth/login')
        .set('X-Forwarded-For', '198.51.100.88, 172.70.1.1')
        .send({ email: 'nope@starwars.dev', password: 'wrong' })
        .expect(401);
    });
  });
});
