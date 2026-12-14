import { Command } from '@nestjs/cqrs';
import { MovieResponseDto } from '../movie-response.dto';
import { CreateMovieDto } from './create-movie.dto';

export class CreateMovieCommand extends Command<MovieResponseDto> {
  constructor(public readonly payload: CreateMovieDto) {
    super();
  }
}
