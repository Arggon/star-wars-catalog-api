import { ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEnum, IsString, MaxLength, MinLength, ValidateIf } from 'class-validator';
import { MediaType } from '../../domain/media-type.enum';
import { CreateMovieDto, trimString } from '../create-movie/create-movie.dto';

export class UpdateMovieDto extends PartialType(CreateMovieDto) {
  @ApiPropertyOptional({ enum: MediaType })
  @ValidateIf((_, value) => value !== undefined)
  @IsEnum(MediaType)
  declare type?: MediaType;

  @ApiPropertyOptional({ example: 'Star Wars: Heir to the Empire', minLength: 1, maxLength: 255 })
  @Transform(trimString)
  @ValidateIf((_, value) => value !== undefined)
  @IsString()
  @MinLength(1)
  @MaxLength(255)
  declare title?: string;
}
