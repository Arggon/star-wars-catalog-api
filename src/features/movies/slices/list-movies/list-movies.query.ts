import { Query } from '@nestjs/cqrs';
import { MediaType } from '../../domain/media-type.enum';
import { PaginatedMoviesResponseDto } from './list-movies.dto';

export class ListMoviesQuery extends Query<PaginatedMoviesResponseDto> {
  constructor(
    public readonly page: number = 1,
    public readonly limit: number = 10,
    public readonly type?: MediaType,
    public readonly search?: string,
  ) {
    super();
  }
}
