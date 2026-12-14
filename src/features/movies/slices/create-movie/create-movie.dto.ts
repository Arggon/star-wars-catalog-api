import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsArray,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { MediaType } from '../../domain/media-type.enum';

export class CreateMovieDto {
  @ApiPropertyOptional({ enum: MediaType, default: MediaType.MOVIE })
  @IsEnum(MediaType)
  @IsOptional()
  type?: MediaType = MediaType.MOVIE;

  @ApiProperty({ example: 'Star Wars: Heir to the Empire', minLength: 1, maxLength: 255 })
  @IsString()
  @MinLength(1)
  @MaxLength(255)
  title!: string;

  @ApiPropertyOptional({ example: 'Grand Admiral Thrawn rallies the Imperial remnant.' })
  @IsString()
  @IsOptional()
  description?: string;

  @ApiPropertyOptional({ example: 10, minimum: 1 })
  @IsInt()
  @Min(1)
  @IsOptional()
  episodeId?: number;

  @ApiPropertyOptional({ example: 'Five years after the Battle of Endor...' })
  @IsString()
  @IsOptional()
  openingCrawl?: string;

  @ApiPropertyOptional({ example: 'Dave Filoni', maxLength: 255 })
  @IsString()
  @MaxLength(255)
  @IsOptional()
  director?: string;

  @ApiPropertyOptional({ example: 'Jon Favreau', maxLength: 255 })
  @IsString()
  @MaxLength(255)
  @IsOptional()
  producer?: string;

  @ApiPropertyOptional({ example: '2027-05-25', maxLength: 32 })
  @IsString()
  @MaxLength(32)
  @IsOptional()
  releaseDate?: string;

  @ApiPropertyOptional({ type: [String], example: ['Tony Gilroy'] })
  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  creators?: string[];

  @ApiPropertyOptional({ example: 'live-action', maxLength: 64 })
  @IsString()
  @MaxLength(64)
  @IsOptional()
  presentation?: string;

  @ApiPropertyOptional({ example: '2022-09-21', maxLength: 32 })
  @IsString()
  @MaxLength(32)
  @IsOptional()
  firstAirDate?: string;

  @ApiPropertyOptional({ example: '2025-05-13', maxLength: 32 })
  @IsString()
  @MaxLength(32)
  @IsOptional()
  lastAirDate?: string;

  @ApiPropertyOptional({ type: [String], example: ['canon'] })
  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  continuity?: string[];
}
