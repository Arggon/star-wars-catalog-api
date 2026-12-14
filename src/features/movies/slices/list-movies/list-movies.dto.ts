import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEnum, IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';
import { PaginationMetaDto } from '../../../../shared/http/paginated-response.dto';
import { MediaType } from '../../domain/media-type.enum';
import { MovieListItemDto } from '../movie-response.dto';

const toNumber = ({ value }: { value: unknown }) =>
  value === undefined ? undefined : value === '' ? Number.NaN : Number(value);

export class ListMoviesQueryDto {
  @ApiPropertyOptional({ enum: MediaType, description: 'Filter by media type (movie or series)' })
  @IsEnum(MediaType)
  @IsOptional()
  type?: MediaType;

  @ApiPropertyOptional({ description: 'Case-insensitive title search (e.g. Mandalorian)' })
  @IsString()
  @MaxLength(100)
  @IsOptional()
  search?: string;

  @ApiPropertyOptional({ type: 'integer', default: 1, minimum: 1, maximum: 100000 })
  @Transform(toNumber)
  @IsInt()
  @Min(1)
  @Max(100000)
  @IsOptional()
  page: number = 1;

  @ApiPropertyOptional({ type: 'integer', default: 10, minimum: 1, maximum: 100 })
  @Transform(toNumber)
  @IsInt()
  @Min(1)
  @Max(100)
  @IsOptional()
  limit: number = 10;
}

export class PaginatedMoviesResponseDto {
  @ApiProperty({ type: [MovieListItemDto] })
  items!: MovieListItemDto[];

  @ApiProperty({ type: PaginationMetaDto })
  meta!: PaginationMetaDto;
}
