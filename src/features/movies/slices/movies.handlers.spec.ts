import { NotFoundException } from '@nestjs/common';
import { Repository, SelectQueryBuilder, UpdateResult } from 'typeorm';
import { MediaType } from '../domain/media-type.enum';
import { MovieEntity } from '../domain/movie.entity';
import { CreateMovieCommand } from './create-movie/create-movie.command';
import { CreateMovieHandler } from './create-movie/create-movie.handler';
import { DeleteMovieCommand } from './delete-movie/delete-movie.command';
import { DeleteMovieHandler } from './delete-movie/delete-movie.handler';
import { GetMovieHandler } from './get-movie/get-movie.handler';
import { GetMovieQuery } from './get-movie/get-movie.query';
import { ListMoviesHandler } from './list-movies/list-movies.handler';
import { ListMoviesQuery } from './list-movies/list-movies.query';
import { UpdateMovieCommand } from './update-movie/update-movie.command';
import { UpdateMovieHandler } from './update-movie/update-movie.handler';

describe('Movies CQRS Handlers', () => {
  let moviesRepository: jest.Mocked<Repository<MovieEntity>>;
  let queryBuilder: jest.Mocked<SelectQueryBuilder<MovieEntity>>;

  const sampleEntity: MovieEntity = {
    id: '11111111-1111-4111-8111-111111111111',
    type: MediaType.MOVIE,
    externalId: '1',
    swapiUrl: 'https://www.swapi.tech/api/v2/films/1',
    title: 'A New Hope',
    description: 'Luke joins the Rebellion.',
    episodeId: 4,
    openingCrawl: 'It is a period of civil war.',
    director: 'George Lucas',
    producer: 'Gary Kurtz',
    releaseDate: '1977-05-25',
    presentation: null,
    continuity: ['canon'],
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
    locallyModified: false,
    deletedAt: null,
  };

  beforeEach(() => {
    queryBuilder = {
      andWhere: jest.fn().mockReturnThis(),
      orderBy: jest.fn().mockReturnThis(),
      addOrderBy: jest.fn().mockReturnThis(),
      skip: jest.fn().mockReturnThis(),
      take: jest.fn().mockReturnThis(),
      getManyAndCount: jest.fn(),
    } as unknown as jest.Mocked<SelectQueryBuilder<MovieEntity>>;

    moviesRepository = {
      createQueryBuilder: jest.fn().mockReturnValue(queryBuilder),
      findOne: jest.fn(),
      create: jest.fn((entity) => entity as MovieEntity),
      save: jest.fn(async (entity) => entity as MovieEntity),
      softDelete: jest.fn(),
    } as unknown as jest.Mocked<Repository<MovieEntity>>;
  });

  describe('ListMoviesHandler', () => {
    it('returns paginated items and applies type and search filters', async () => {
      queryBuilder.getManyAndCount.mockResolvedValue([[sampleEntity], 25]);
      const handler = new ListMoviesHandler(moviesRepository);

      const result = await handler.execute(new ListMoviesQuery(2, 10, MediaType.MOVIE, 'Hope'));

      expect(queryBuilder.andWhere).toHaveBeenCalledWith('movie.type = :type', {
        type: MediaType.MOVIE,
      });
      expect(queryBuilder.andWhere).toHaveBeenCalledWith("movie.title ILIKE :search ESCAPE '\\'", {
        search: '%Hope%',
      });
      expect(queryBuilder.skip).toHaveBeenCalledWith(10);
      expect(queryBuilder.take).toHaveBeenCalledWith(10);
      expect(result).toEqual({
        items: [
          {
            id: sampleEntity.id,
            type: MediaType.MOVIE,
            externalId: '1',
            swapiUrl: 'https://www.swapi.tech/api/v2/films/1',
            title: 'A New Hope',
            description: 'Luke joins the Rebellion.',
            episodeId: 4,
            director: 'George Lucas',
            producer: 'Gary Kurtz',
            releaseDate: '1977-05-25',
            continuity: ['canon'],
            createdAt: sampleEntity.createdAt,
            updatedAt: sampleEntity.updatedAt,
          },
        ],
        meta: { total: 25, page: 2, limit: 10, totalPages: 3 },
      });
      expect('openingCrawl' in result.items[0]).toBe(false);
      expect('presentation' in result.items[0]).toBe(false);
    });
  });

  describe('ListMoviesHandler wildcard escaping', () => {
    it('escapes %, _ and backslash in search terms', async () => {
      queryBuilder.getManyAndCount.mockResolvedValue([[], 0]);
      const handler = new ListMoviesHandler(moviesRepository);

      await handler.execute(new ListMoviesQuery(1, 10, undefined, '100%_a\\b'));

      expect(queryBuilder.andWhere).toHaveBeenCalledWith(expect.any(String), {
        search: '%100\\%\\_a\\\\b%',
      });
    });
  });

  describe('GetMovieHandler', () => {
    it('returns full mapped movie without null fields when found', async () => {
      moviesRepository.findOne.mockResolvedValue(sampleEntity);
      const handler = new GetMovieHandler(moviesRepository);

      const result = await handler.execute(new GetMovieQuery(sampleEntity.id));
      expect(result).toEqual({
        id: sampleEntity.id,
        type: MediaType.MOVIE,
        externalId: '1',
        swapiUrl: 'https://www.swapi.tech/api/v2/films/1',
        title: 'A New Hope',
        description: 'Luke joins the Rebellion.',
        episodeId: 4,
        openingCrawl: 'It is a period of civil war.',
        director: 'George Lucas',
        producer: 'Gary Kurtz',
        releaseDate: '1977-05-25',
        continuity: ['canon'],
        createdAt: sampleEntity.createdAt,
        updatedAt: sampleEntity.updatedAt,
      });
      expect('presentation' in result).toBe(false);
    });

    it('throws NotFoundException when movie does not exist', async () => {
      moviesRepository.findOne.mockResolvedValue(null);
      const handler = new GetMovieHandler(moviesRepository);

      await expect(handler.execute(new GetMovieQuery('missing-id'))).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });

  describe('CreateMovieHandler', () => {
    it('creates a movie or series with trimmed title and default MediaType.MOVIE', async () => {
      const handler = new CreateMovieHandler(moviesRepository);
      const created = await handler.execute(
        new CreateMovieCommand({
          title: '  Andor  ',
          type: MediaType.SERIES,
          presentation: 'live-action',
        }),
      );

      expect(moviesRepository.create).toHaveBeenCalledWith(
        expect.objectContaining({
          type: MediaType.SERIES,
          title: 'Andor',
          presentation: 'live-action',
          externalId: null,
        }),
      );
      expect(created.title).toBe('Andor');
      expect(created.presentation).toBe('live-action');
      expect(Object.values(created)).not.toContain(null);
      expect('episodeId' in created).toBe(false);
      expect('openingCrawl' in created).toBe(false);
    });
  });

  describe('UpdateMovieHandler', () => {
    it('updates provided fields and persists entity', async () => {
      moviesRepository.findOne.mockResolvedValue({ ...sampleEntity });
      const handler = new UpdateMovieHandler(moviesRepository);

      const updated = await handler.execute(
        new UpdateMovieCommand(sampleEntity.id, {
          title: 'Star Wars: Episode IV - A New Hope',
          director: 'George Lucas',
        }),
      );

      expect(updated.title).toBe('Star Wars: Episode IV - A New Hope');
      expect(Object.values(updated)).not.toContain(null);
      expect('presentation' in updated).toBe(false);
      expect(moviesRepository.save).toHaveBeenCalledWith(
        expect.objectContaining({ locallyModified: true }),
      );
    });

    it('clears movie-only fields and marks locallyModified when switching to series', async () => {
      moviesRepository.findOne.mockResolvedValue({ ...sampleEntity });
      const handler = new UpdateMovieHandler(moviesRepository);

      const updated = await handler.execute(
        new UpdateMovieCommand(sampleEntity.id, {
          type: MediaType.SERIES,
          presentation: 'animated',
        }),
      );

      expect(moviesRepository.save).toHaveBeenCalledWith(
        expect.objectContaining({
          type: MediaType.SERIES,
          locallyModified: true,
          episodeId: null,
          openingCrawl: null,
          director: null,
          producer: null,
          releaseDate: null,
          presentation: 'animated',
        }),
      );
      expect(updated.type).toBe(MediaType.SERIES);
      expect(updated.presentation).toBe('animated');
      expect('director' in updated).toBe(false);
    });

    it('throws NotFoundException when updating a missing movie', async () => {
      moviesRepository.findOne.mockResolvedValue(null);
      const handler = new UpdateMovieHandler(moviesRepository);

      await expect(
        handler.execute(new UpdateMovieCommand('missing-id', { title: 'Updated' })),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  describe('DeleteMovieHandler', () => {
    it('soft-deletes existing movie', async () => {
      moviesRepository.softDelete.mockResolvedValue({ affected: 1 } as UpdateResult);
      const handler = new DeleteMovieHandler(moviesRepository);

      await expect(
        handler.execute(new DeleteMovieCommand(sampleEntity.id)),
      ).resolves.toBeUndefined();
      expect(moviesRepository.softDelete).toHaveBeenCalledWith({ id: sampleEntity.id });
    });

    it('throws NotFoundException when movie does not exist', async () => {
      moviesRepository.softDelete.mockResolvedValue({ affected: 0 } as UpdateResult);
      const handler = new DeleteMovieHandler(moviesRepository);

      await expect(handler.execute(new DeleteMovieCommand('missing-id'))).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });
});
