import { ApiProperty, ApiPropertyOptional, OmitType } from '@nestjs/swagger';
import { MediaType } from '../domain/media-type.enum';

export class MovieResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ enum: MediaType, example: MediaType.MOVIE })
  type!: MediaType;

  @ApiPropertyOptional({ type: String, example: '1' })
  externalId?: string;

  @ApiPropertyOptional({
    type: String,
    example: 'https://www.swapi.tech/api/v2/films/1',
  })
  swapiUrl?: string;

  @ApiProperty({ example: 'A New Hope' })
  title!: string;

  @ApiPropertyOptional({ type: String })
  description?: string;

  @ApiPropertyOptional({ type: 'integer', example: 4 })
  episodeId?: number;

  @ApiPropertyOptional({ type: String })
  openingCrawl?: string;

  @ApiPropertyOptional({ type: String, example: 'George Lucas' })
  director?: string;

  @ApiPropertyOptional({ type: String, example: 'Gary Kurtz, Rick McCallum' })
  producer?: string;

  @ApiPropertyOptional({ type: String, format: 'date', example: '1977-05-25' })
  releaseDate?: string;

  @ApiPropertyOptional({ type: String, example: 'live-action' })
  presentation?: string;

  @ApiPropertyOptional({ type: [String], example: ['canon'] })
  continuity?: string[];

  @ApiProperty({ format: 'date-time' })
  createdAt!: Date;

  @ApiProperty({ format: 'date-time' })
  updatedAt!: Date;
}

export class MovieListItemDto extends OmitType(MovieResponseDto, ['openingCrawl'] as const) {}
