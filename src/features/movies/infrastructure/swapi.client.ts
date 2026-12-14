import { BadGatewayException, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { MediaType } from '../domain/media-type.enum';
import {
  NormalizedMediaItem,
  SwapiFilmProperties,
  SwapiListResponse,
  SwapiRecord,
  SwapiSeriesProperties,
} from './swapi.types';

const MAX_PAGES = 50;
const PAGE_LIMIT = 100;
const REQUEST_TIMEOUT_MS = 15_000;

@Injectable()
export class SwapiClient {
  private readonly logger = new Logger(SwapiClient.name);
  private readonly baseUrl: string;

  constructor(configService: ConfigService) {
    this.baseUrl = configService
      .get<string>('SWAPI_BASE_URL', 'https://www.swapi.tech/api/v2')
      .replace(/\/+$/, '');
  }

  async fetchFilms(): Promise<NormalizedMediaItem[]> {
    const records = await this.fetchAllPages<SwapiFilmProperties>('films');
    return records.map((record) => this.mapFilm(record));
  }

  async fetchSeries(): Promise<NormalizedMediaItem[]> {
    const records = await this.fetchAllPages<SwapiSeriesProperties>('series');
    return records.map((record) => this.mapSeries(record));
  }

  private async fetchAllPages<TProperties>(
    resource: 'films' | 'series',
  ): Promise<SwapiRecord<TProperties>[]> {
    const collected: SwapiRecord<TProperties>[] = [];
    let nextUrl: string | null = `${this.baseUrl}/${resource}?page=1&limit=${PAGE_LIMIT}`;
    let pagesVisited = 0;

    while (nextUrl && pagesVisited < MAX_PAGES) {
      pagesVisited += 1;
      const page: SwapiListResponse<TProperties> =
        await this.fetchJson<SwapiListResponse<TProperties>>(nextUrl);
      if (Array.isArray(page.results)) {
        collected.push(...page.results);
      }
      nextUrl = page.next ?? null;
    }

    this.logger.log(
      `Fetched ${collected.length} ${resource} from SWAPI v2 (${pagesVisited} page(s))`,
    );
    return collected;
  }

  private async fetchJson<T>(url: string): Promise<T> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    try {
      const response = await fetch(url, {
        headers: { Accept: 'application/json' },
        signal: controller.signal,
      });

      if (!response.ok) {
        throw new BadGatewayException(
          `SWAPI request failed with status ${response.status} for ${url}`,
        );
      }

      return (await response.json()) as T;
    } catch (error) {
      if (error instanceof BadGatewayException) {
        throw error;
      }
      const message = error instanceof Error ? error.message : String(error);
      throw new BadGatewayException(`Failed to fetch SWAPI resource (${url}): ${message}`);
    } finally {
      clearTimeout(timeout);
    }
  }

  private mapFilm(record: SwapiRecord<SwapiFilmProperties>): NormalizedMediaItem {
    const props = record.properties;
    return {
      type: MediaType.MOVIE,
      externalId: record.uid,
      swapiUrl: record.url,
      title: props.title,
      description: record.description ?? null,
      episodeId: props.episode_id ?? null,
      openingCrawl: props.opening_crawl ?? null,
      director: props.director ?? null,
      producer: props.producer ?? null,
      releaseDate: props.release_date ?? null,
      creators: null,
      presentation: null,
      firstAirDate: null,
      lastAirDate: null,
      continuity: record.continuity ?? null,
    };
  }

  private mapSeries(record: SwapiRecord<SwapiSeriesProperties>): NormalizedMediaItem {
    const props = record.properties;
    return {
      type: MediaType.SERIES,
      externalId: record.uid,
      swapiUrl: record.url,
      title: props.title,
      description: record.description ?? null,
      episodeId: null,
      openingCrawl: null,
      director: null,
      producer: null,
      releaseDate: null,
      creators: props.creators ?? null,
      presentation: props.presentation ?? null,
      firstAirDate: props.first_air_date ?? null,
      lastAirDate: props.last_air_date ?? null,
      continuity: record.continuity ?? null,
    };
  }
}
