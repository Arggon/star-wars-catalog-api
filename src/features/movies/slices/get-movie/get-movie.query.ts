import { Query } from '@nestjs/cqrs';
import { MovieResponseDto } from '../movie-response.dto';

export class GetMovieQuery extends Query<MovieResponseDto> {
  constructor(public readonly id: string) {
    super();
  }
}
