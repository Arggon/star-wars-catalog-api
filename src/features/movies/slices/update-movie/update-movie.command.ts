import { Command } from '@nestjs/cqrs';
import { MovieResponseDto } from '../movie-response.dto';
import { UpdateMovieDto } from './update-movie.dto';

export class UpdateMovieCommand extends Command<MovieResponseDto> {
  constructor(
    public readonly id: string,
    public readonly payload: UpdateMovieDto,
  ) {
    super();
  }
}
