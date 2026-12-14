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
const MAX_REDIRECTS = 3;

const clamp = (value: unknown, max: number): string | null =>
  typeof value === 'string' ? value.slice(0, max) : null;

@Injectable()
export class SwapiClient {
  private readonly logger = new Logger(SwapiClient.name);
  private readonly baseUrl: string;
  private readonly baseOrigin: string;

  constructor(configService: ConfigService) {
    this.baseUrl = configService
      .get<string>('SWAPI_BASE_URL', 'https://www.swapi.tech/api/v2')
      .replace(/\/+$/, '');
    this.baseOrigin = new URL(this.baseUrl).origin;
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
    const visited = new Set<string>();

    while (nextUrl && pagesVisited < MAX_PAGES) {
      this.assertSameOrigin(nextUrl);
      if (visited.has(nextUrl)) {
        this.logger.warn(`SWAPI pagination cycle detected at ${nextUrl}; stopping`);
        break;
      }
      visited.add(nextUrl);
      pagesVisited += 1;
      const page: SwapiListResponse<TProperties> =
        await this.fetchJson<SwapiListResponse<TProperties>>(nextUrl);
      if (Array.isArray(page.results)) {
        for (const record of page.results) {
          if (this.isValidRecord<TProperties>(record)) {
            collected.push(record);
          } else {
            this.logger.warn(`Skipping malformed SWAPI ${resource} record`);
          }
        }
      }
      nextUrl = page.next ?? null;
    }

    this.logger.log(
      `Fetched ${collected.length} ${resource} from SWAPI v2 (${pagesVisited} page(s))`,
    );
    return collected;
  }

  private assertSameOrigin(url: string): URL {
    let parsed: URL;
    try {
      parsed = new URL(url);
    } catch {
      throw new BadGatewayException('SWAPI returned an invalid URL');
    }
    if (
      (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') ||
      parsed.origin !== this.baseOrigin
    ) {
      this.logger.warn(`Rejected untrusted SWAPI URL: ${url}`);
      throw new BadGatewayException('SWAPI returned an untrusted URL');
    }
    return parsed;
  }

  private isValidRecord<TProperties>(record: unknown): record is SwapiRecord<TProperties> {
    const candidate = record as Partial<SwapiRecord<{ title?: unknown }>> | null;
    return (
      typeof candidate?.uid === 'string' &&
      candidate.uid.length > 0 &&
      typeof candidate.properties?.title === 'string' &&
      candidate.properties.title.length > 0
    );
  }

  private async fetchJson<T>(initialUrl: string): Promise<T> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    let url = initialUrl;

    try {
      for (let redirects = 0; redirects <= MAX_REDIRECTS; redirects++) {
        const response = await fetch(url, {
          headers: { Accept: 'application/json' },
          redirect: 'manual',
          signal: controller.signal,
        });

        if (response.status >= 300 && response.status < 400) {
          const location = response.headers?.get?.('location');
          if (!location) {
            throw new BadGatewayException('SWAPI redirect without Location header');
          }
          url = this.assertSameOrigin(new URL(location, url).toString()).toString();
          continue;
        }

        if (!response.ok) {
          this.logger.warn(`SWAPI request failed with status ${response.status} for ${url}`);
          throw new BadGatewayException(`SWAPI request failed with status ${response.status}`);
        }

        return (await response.json()) as T;
      }
      throw new BadGatewayException('SWAPI redirected too many times');
    } catch (error) {
      if (error instanceof BadGatewayException) {
        throw error;
      }
      const message = error instanceof Error ? error.message : String(error);
      this.logger.warn(`Failed to fetch SWAPI resource (${url}): ${message}`);
      throw new BadGatewayException('Failed to fetch SWAPI resource');
    } finally {
      clearTimeout(timeout);
    }
  }

  private mapFilm(record: SwapiRecord<SwapiFilmProperties>): NormalizedMediaItem {
    const props = record.properties;
    return {
      type: MediaType.MOVIE,
      externalId: record.uid.slice(0, 64),
      swapiUrl: clamp(record.url, 500) ?? '',
      title: props.title.slice(0, 255),
      description: typeof record.description === 'string' ? record.description : null,
      episodeId: Number.isInteger(props.episode_id) ? (props.episode_id as number) : null,
      openingCrawl: typeof props.opening_crawl === 'string' ? props.opening_crawl : null,
      director: clamp(props.director, 255),
      producer: clamp(props.producer, 255),
      releaseDate: this.toIsoDate(props.release_date),
      presentation: null,
      continuity: this.toContinuity(record.continuity),
    };
  }

  private mapSeries(record: SwapiRecord<SwapiSeriesProperties>): NormalizedMediaItem {
    const props = record.properties;
    return {
      type: MediaType.SERIES,
      externalId: record.uid.slice(0, 64),
      swapiUrl: clamp(record.url, 500) ?? '',
      title: props.title.slice(0, 255),
      description: typeof record.description === 'string' ? record.description : null,
      episodeId: null,
      openingCrawl: null,
      director: null,
      producer: null,
      releaseDate: null,
      presentation: clamp(props.presentation, 64),
      continuity: this.toContinuity(record.continuity),
    };
  }

  private toIsoDate(value: unknown): string | null {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
      return null;
    }
    const parsed = new Date(`${value}T00:00:00.000Z`);
    return !Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(value) ? value : null;
  }

  private toContinuity(value: unknown): string[] | null {
    if (!Array.isArray(value)) return null;
    return value.filter((item): item is string => typeof item === 'string');
  }
}
