import { MediaType } from '../domain/media-type.enum';
import { MovieEntity } from '../domain/movie.entity';
import { toMovieListItem, toMovieResponse } from './movie-response.mapper';

describe('movie-response.mapper', () => {
  const baseTimestamps = {
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
    locallyModified: false,
    deletedAt: null,
  };

  it('maps a movie response with openingCrawl and omits nulls and series-only fields', () => {
    const entity: MovieEntity = {
      id: '11111111-1111-4111-8111-111111111111',
      type: MediaType.MOVIE,
      externalId: '1',
      swapiUrl: 'https://www.swapi.tech/api/v2/films/1',
      title: 'A New Hope',
      description: null,
      episodeId: 4,
      openingCrawl: 'It is a period of civil war.',
      director: 'George Lucas',
      producer: null,
      releaseDate: '1977-05-25',
      presentation: 'live-action',
      continuity: ['canon'],
      ...baseTimestamps,
    };

    const detail = toMovieResponse(entity);
    expect(detail).toEqual({
      id: entity.id,
      type: MediaType.MOVIE,
      externalId: '1',
      swapiUrl: 'https://www.swapi.tech/api/v2/films/1',
      title: 'A New Hope',
      episodeId: 4,
      openingCrawl: 'It is a period of civil war.',
      director: 'George Lucas',
      releaseDate: '1977-05-25',
      continuity: ['canon'],
      createdAt: baseTimestamps.createdAt,
      updatedAt: baseTimestamps.updatedAt,
    });
    expect('description' in detail).toBe(false);
    expect('producer' in detail).toBe(false);
    expect('presentation' in detail).toBe(false);

    const listItem = toMovieListItem(entity);
    expect('openingCrawl' in listItem).toBe(false);
    expect('presentation' in listItem).toBe(false);
    expect(Object.values(listItem)).not.toContain(null);
  });

  it('maps a series response with presentation and never emits movie-only fields', () => {
    const entity: MovieEntity = {
      id: '22222222-2222-4222-8222-222222222222',
      type: MediaType.SERIES,
      externalId: '4',
      swapiUrl: 'https://www.swapi.tech/api/v2/series/4',
      title: 'The Mandalorian',
      description: 'Din Djarin and Grogu.',
      episodeId: 1,
      openingCrawl: 'Should not appear',
      director: 'Should not appear',
      producer: 'Should not appear',
      releaseDate: '2019-11-12',
      presentation: 'live-action',
      continuity: null,
      ...baseTimestamps,
    };

    const detail = toMovieResponse(entity);
    expect(detail).toEqual({
      id: entity.id,
      type: MediaType.SERIES,
      externalId: '4',
      swapiUrl: 'https://www.swapi.tech/api/v2/series/4',
      title: 'The Mandalorian',
      description: 'Din Djarin and Grogu.',
      presentation: 'live-action',
      createdAt: baseTimestamps.createdAt,
      updatedAt: baseTimestamps.updatedAt,
    });
    for (const forbidden of ['episodeId', 'openingCrawl', 'director', 'producer', 'releaseDate']) {
      expect(forbidden in detail).toBe(false);
    }
    expect('continuity' in detail).toBe(false);
  });
});
