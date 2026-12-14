import { BadGatewayException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { MediaType } from '../domain/media-type.enum';
import { SwapiClient } from './swapi.client';

describe('SwapiClient', () => {
  const originalFetch = global.fetch;
  let client: SwapiClient;

  beforeEach(() => {
    const configService = {
      get: jest.fn().mockReturnValue('https://www.swapi.tech/api/v2'),
    } as unknown as ConfigService;
    client = new SwapiClient(configService);
  });

  afterEach(() => {
    global.fetch = originalFetch;
    jest.restoreAllMocks();
  });

  it('fetches paginated films and normalizes full and minimal SWAPI v2 records', async () => {
    const fetchMock = jest
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          message: 'ok',
          count: 2,
          page: 1,
          limit: 100,
          next: 'https://www.swapi.tech/api/v2/films?page=2&limit=100',
          previous: null,
          results: [
            {
              uid: '1',
              description: 'Luke joins the Rebellion.',
              url: 'https://www.swapi.tech/api/v2/films/1',
              properties: {
                title: 'A New Hope',
                episode_id: 4,
                opening_crawl: 'It is a period of civil war.',
                director: 'George Lucas',
                producer: 'Gary Kurtz',
                release_date: '1977-05-25',
              },
            },
          ],
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          message: 'ok',
          count: 2,
          page: 2,
          limit: 100,
          next: null,
          previous: 'https://www.swapi.tech/api/v2/films?page=1&limit=100',
          results: [
            {
              uid: '7',
              description: 'Jyn Erso steals Death Star plans.',
              url: 'https://www.swapi.tech/api/v2/films/7',
              properties: {
                title: 'Rogue One: A Star Wars Story',
              },
              continuity: ['canon'],
            },
          ],
        }),
      });

    global.fetch = fetchMock as unknown as typeof fetch;

    const films = await client.fetchFilms();

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(films).toHaveLength(2);
    expect(films[0]).toMatchObject({
      type: MediaType.MOVIE,
      externalId: '1',
      title: 'A New Hope',
      episodeId: 4,
      director: 'George Lucas',
      releaseDate: '1977-05-25',
    });
    expect(films[1]).toMatchObject({
      type: MediaType.MOVIE,
      externalId: '7',
      title: 'Rogue One: A Star Wars Story',
      episodeId: null,
      director: null,
      releaseDate: null,
      continuity: ['canon'],
    });
  });

  it('fetches and normalizes SWAPI v2 series records', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        message: 'ok',
        count: 1,
        page: 1,
        limit: 100,
        next: null,
        previous: null,
        results: [
          {
            uid: '4',
            description: 'Bounty hunter Din Djarin and Grogu.',
            url: 'https://www.swapi.tech/api/v2/series/4',
            properties: {
              title: 'The Mandalorian',
              presentation: 'live-action',
              creators: ['Jon Favreau'],
              first_air_date: '2019-11-12',
            },
            continuity: ['canon'],
          },
        ],
      }),
    }) as unknown as typeof fetch;

    const series = await client.fetchSeries();

    expect(series).toEqual([
      expect.objectContaining({
        type: MediaType.SERIES,
        externalId: '4',
        title: 'The Mandalorian',
        presentation: 'live-action',
        creators: ['Jon Favreau'],
        firstAirDate: '2019-11-12',
        lastAirDate: null,
        continuity: ['canon'],
      }),
    ]);
  });

  it('throws BadGatewayException when upstream returns non-2xx response', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: false,
      status: 503,
    }) as unknown as typeof fetch;

    await expect(client.fetchFilms()).rejects.toBeInstanceOf(BadGatewayException);
  });
});
