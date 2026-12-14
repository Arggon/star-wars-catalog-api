import { Repository } from 'typeorm';
import { MediaType } from '../../domain/media-type.enum';
import { MovieEntity } from '../../domain/movie.entity';
import { SwapiClient } from '../../infrastructure/swapi.client';
import { NormalizedMediaItem } from '../../infrastructure/swapi.types';
import { SyncSwapiCommand } from './sync-swapi.command';
import { SyncScope } from './sync-swapi.dto';
import { SyncSwapiHandler } from './sync-swapi.handler';

describe('SyncSwapiHandler', () => {
  let moviesRepository: jest.Mocked<Repository<MovieEntity>>;
  let swapiClient: jest.Mocked<SwapiClient>;
  let handler: SyncSwapiHandler;

  const sampleFilm: NormalizedMediaItem = {
    type: MediaType.MOVIE,
    externalId: '1',
    swapiUrl: 'https://www.swapi.tech/api/v2/films/1',
    title: 'A New Hope',
    description: 'Classic Star Wars film.',
    episodeId: 4,
    openingCrawl: 'It is a period of civil war.',
    director: 'George Lucas',
    producer: 'Gary Kurtz',
    releaseDate: '1977-05-25',
    presentation: null,
    continuity: ['canon'],
  };

  const sampleSeries: NormalizedMediaItem = {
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
  };

  beforeEach(() => {
    moviesRepository = {
      find: jest.fn(),
      upsert: jest.fn().mockResolvedValue(undefined),
    } as unknown as jest.Mocked<Repository<MovieEntity>>;

    swapiClient = {
      fetchFilms: jest.fn().mockResolvedValue([sampleFilm]),
      fetchSeries: jest.fn().mockResolvedValue([sampleSeries]),
    } as unknown as jest.Mocked<SwapiClient>;

    handler = new SyncSwapiHandler(moviesRepository, swapiClient);
  });

  it('syncs both films and series idempotently and reports created/updated counts', async () => {
    moviesRepository.find
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([{ id: 'existing-series-uuid', externalId: '4' } as MovieEntity]);

    const result = await handler.execute(new SyncSwapiCommand(SyncScope.ALL));

    expect(swapiClient.fetchFilms).toHaveBeenCalledTimes(1);
    expect(swapiClient.fetchSeries).toHaveBeenCalledTimes(1);
    expect(moviesRepository.upsert).toHaveBeenNthCalledWith(1, [sampleFilm], {
      conflictPaths: ['type', 'externalId'],
      skipUpdateIfNoValuesChanged: true,
    });
    expect(moviesRepository.upsert).toHaveBeenNthCalledWith(2, [sampleSeries], {
      conflictPaths: ['type', 'externalId'],
      skipUpdateIfNoValuesChanged: true,
    });
    expect(result).toMatchObject({
      scope: SyncScope.ALL,
      syncedTotal: 2,
      movies: { fetched: 1, created: 1, updated: 0, skipped: 0 },
      series: { fetched: 1, created: 0, updated: 1, skipped: 0 },
    });
  });

  it('skips locally modified and soft-deleted items during sync', async () => {
    moviesRepository.find
      .mockResolvedValueOnce([
        { id: 'u1', externalId: '1', locallyModified: true, deletedAt: null } as MovieEntity,
      ])
      .mockResolvedValueOnce([
        {
          id: 'u2',
          externalId: '4',
          locallyModified: false,
          deletedAt: new Date(),
        } as MovieEntity,
      ]);

    const result = await handler.execute(new SyncSwapiCommand(SyncScope.ALL));

    expect(moviesRepository.upsert).not.toHaveBeenCalled();
    expect(result).toMatchObject({
      syncedTotal: 0,
      movies: { fetched: 1, created: 0, updated: 0, skipped: 1 },
      series: { fetched: 1, created: 0, updated: 0, skipped: 1 },
    });
  });

  it('deduplicates upstream items sharing an externalId', async () => {
    moviesRepository.find.mockResolvedValue([]);
    swapiClient.fetchFilms.mockResolvedValue([sampleFilm, { ...sampleFilm, title: 'Dup' }]);

    const result = await handler.execute(new SyncSwapiCommand(SyncScope.FILMS));

    expect(moviesRepository.upsert).toHaveBeenCalledWith(
      [expect.objectContaining({ externalId: '1', title: 'Dup' })],
      expect.anything(),
    );
    expect(result.movies).toEqual({ fetched: 1, created: 1, updated: 0, skipped: 0 });
  });

  it('only fetches films when scope is FILMS', async () => {
    moviesRepository.find.mockResolvedValue([]);

    const result = await handler.execute(new SyncSwapiCommand(SyncScope.FILMS));

    expect(swapiClient.fetchFilms).toHaveBeenCalledTimes(1);
    expect(swapiClient.fetchSeries).not.toHaveBeenCalled();
    expect(result.series).toEqual({ fetched: 0, created: 0, updated: 0, skipped: 0 });
    expect(result.movies).toEqual({ fetched: 1, created: 1, updated: 0, skipped: 0 });
  });

  it('only fetches series when scope is SERIES', async () => {
    moviesRepository.find.mockResolvedValue([]);

    const result = await handler.execute(new SyncSwapiCommand(SyncScope.SERIES));

    expect(swapiClient.fetchFilms).not.toHaveBeenCalled();
    expect(swapiClient.fetchSeries).toHaveBeenCalledTimes(1);
    expect(result.movies).toEqual({ fetched: 0, created: 0, updated: 0, skipped: 0 });
    expect(result.series).toEqual({ fetched: 1, created: 1, updated: 0, skipped: 0 });
  });
});
