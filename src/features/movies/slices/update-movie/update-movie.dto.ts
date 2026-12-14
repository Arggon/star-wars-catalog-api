import { PartialType } from '@nestjs/swagger';
import { CreateMovieDto } from '../create-movie/create-movie.dto';

export class UpdateMovieDto extends PartialType(CreateMovieDto) {}
