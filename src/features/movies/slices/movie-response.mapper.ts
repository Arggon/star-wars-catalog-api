import { MediaType } from '../domain/media-type.enum';
import { MovieEntity } from '../domain/movie.entity';
import { MovieListItemDto, MovieResponseDto } from './movie-response.dto';

function mapMovie(entity: MovieEntity, includeOpeningCrawl: boolean): MovieResponseDto {
  const dto: MovieResponseDto = {
    id: entity.id,
    type: entity.type,
    title: entity.title,
    createdAt: entity.createdAt,
    updatedAt: entity.updatedAt,
  };

  if (entity.externalId != null) dto.externalId = entity.externalId;
  if (entity.swapiUrl != null) dto.swapiUrl = entity.swapiUrl;
  if (entity.description != null) dto.description = entity.description;

  switch (entity.type) {
    case MediaType.MOVIE:
      if (entity.episodeId != null) dto.episodeId = entity.episodeId;
      if (includeOpeningCrawl && entity.openingCrawl != null) {
        dto.openingCrawl = entity.openingCrawl;
      }
      if (entity.director != null) dto.director = entity.director;
      if (entity.producer != null) dto.producer = entity.producer;
      if (entity.releaseDate != null) dto.releaseDate = entity.releaseDate;
      break;
    case MediaType.SERIES:
      if (entity.presentation != null) dto.presentation = entity.presentation;
      break;
    default: {
      const exhaustive: never = entity.type;
      return exhaustive;
    }
  }

  if (entity.continuity != null) dto.continuity = entity.continuity;

  return dto;
}

export function toMovieResponse(entity: MovieEntity): MovieResponseDto {
  return mapMovie(entity, true);
}

export function toMovieListItem(entity: MovieEntity): MovieListItemDto {
  return mapMovie(entity, false);
}
