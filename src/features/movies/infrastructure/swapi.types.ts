import { MediaType } from '../domain/media-type.enum';

export interface SwapiFilmProperties {
  title: string;
  episode_id?: number;
  opening_crawl?: string;
  director?: string;
  producer?: string;
  release_date?: string;
}

export interface SwapiSeriesProperties {
  title: string;
  creators?: string[];
  presentation?: string;
  first_air_date?: string;
  last_air_date?: string;
}

export interface SwapiRecord<TProperties> {
  uid: string;
  description?: string;
  url: string;
  properties: TProperties;
  continuity?: string[];
}

export interface SwapiListResponse<TProperties> {
  message: string;
  count: number;
  page: number;
  limit: number;
  next: string | null;
  previous: string | null;
  results: SwapiRecord<TProperties>[];
}

export interface NormalizedMediaItem {
  type: MediaType;
  externalId: string;
  swapiUrl: string;
  title: string;
  description: string | null;
  episodeId: number | null;
  openingCrawl: string | null;
  director: string | null;
  producer: string | null;
  releaseDate: string | null;
  creators: string[] | null;
  presentation: string | null;
  firstAirDate: string | null;
  lastAirDate: string | null;
  continuity: string[] | null;
}
