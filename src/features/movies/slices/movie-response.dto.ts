import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { MediaType } from '../domain/media-type.enum';

export class MovieResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ enum: MediaType, example: MediaType.MOVIE })
  type!: MediaType;

  @ApiPropertyOptional({ type: String, nullable: true, example: '1' })
  externalId!: string | null;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    example: 'https://www.swapi.tech/api/v2/films/1',
  })
  swapiUrl!: string | null;

  @ApiProperty({ example: 'A New Hope' })
  title!: string;

  @ApiPropertyOptional({ type: String, nullable: true })
  description!: string | null;

  @ApiPropertyOptional({ type: 'integer', nullable: true, example: 4 })
  episodeId!: number | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  openingCrawl!: string | null;

  @ApiPropertyOptional({ type: String, nullable: true, example: 'George Lucas' })
  director!: string | null;

  @ApiPropertyOptional({ type: String, nullable: true, example: 'Gary Kurtz, Rick McCallum' })
  producer!: string | null;

  @ApiPropertyOptional({ type: String, nullable: true, example: '1977-05-25' })
  releaseDate!: string | null;

  @ApiPropertyOptional({ nullable: true, type: [String], example: ['Jon Favreau'] })
  creators!: string[] | null;

  @ApiPropertyOptional({ type: String, nullable: true, example: 'live-action' })
  presentation!: string | null;

  @ApiPropertyOptional({ type: String, nullable: true, example: '2019-11-12' })
  firstAirDate!: string | null;

  @ApiPropertyOptional({ type: String, nullable: true, example: null })
  lastAirDate!: string | null;

  @ApiPropertyOptional({ nullable: true, type: [String], example: ['canon'] })
  continuity!: string[] | null;

  @ApiProperty({ format: 'date-time' })
  createdAt!: Date;

  @ApiProperty({ format: 'date-time' })
  updatedAt!: Date;
}
