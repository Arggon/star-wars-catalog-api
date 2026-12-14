import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsDateString,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateIf,
} from 'class-validator';
import { MediaType } from '../../domain/media-type.enum';

export const trimString = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

export class CreateMovieDto {
  @ApiPropertyOptional({ enum: MediaType, default: MediaType.MOVIE })
  @ValidateIf((_, value) => value !== undefined)
  @IsEnum(MediaType)
  type?: MediaType = MediaType.MOVIE;

  @ApiProperty({ example: 'Star Wars: Heir to the Empire', minLength: 1, maxLength: 255 })
  @Transform(trimString)
  @IsString()
  @MinLength(1)
  @MaxLength(255)
  title!: string;

  @ApiPropertyOptional({
    example: 'Grand Admiral Thrawn rallies the Imperial remnant.',
    maxLength: 5000,
  })
  @IsString()
  @MaxLength(5000)
  @IsOptional()
  description?: string;

  @ApiPropertyOptional({ example: 10, minimum: 1, maximum: 2147483647 })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  @IsOptional()
  episodeId?: number;

  @ApiPropertyOptional({ example: 'Five years after the Battle of Endor...', maxLength: 10000 })
  @IsString()
  @MaxLength(10000)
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

  @ApiPropertyOptional({ example: '2027-05-25', format: 'date' })
  @IsDateString({ strict: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'releaseDate must be in YYYY-MM-DD format' })
  @IsOptional()
  releaseDate?: string;

  @ApiPropertyOptional({ example: 'live-action', maxLength: 64 })
  @IsString()
  @MaxLength(64)
  @IsOptional()
  presentation?: string;

  @ApiPropertyOptional({ type: [String], example: ['canon'], maxItems: 20 })
  @IsArray()
  @ArrayMaxSize(20)
  @IsString({ each: true })
  @MinLength(1, { each: true })
  @MaxLength(64, { each: true })
  @IsOptional()
  continuity?: string[];
}
