import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { MovieEntity } from '../../domain/movie.entity';
import { toMovieListItem } from '../movie-response.mapper';
import { PaginatedMoviesResponseDto } from './list-movies.dto';
import { ListMoviesQuery } from './list-movies.query';

@QueryHandler(ListMoviesQuery)
export class ListMoviesHandler implements IQueryHandler<
  ListMoviesQuery,
  PaginatedMoviesResponseDto
> {
  constructor(
    @InjectRepository(MovieEntity)
    private readonly moviesRepository: Repository<MovieEntity>,
  ) {}

  async execute(query: ListMoviesQuery): Promise<PaginatedMoviesResponseDto> {
    const qb = this.moviesRepository.createQueryBuilder('movie');

    if (query.type) {
      qb.andWhere('movie.type = :type', { type: query.type });
    }

    if (query.search?.trim()) {
      const escaped = query.search.trim().replace(/[\\%_]/g, '\\$&');
      qb.andWhere("movie.title ILIKE :search ESCAPE '\\'", { search: `%${escaped}%` });
    }

    qb.orderBy('movie.type', 'ASC')
      .addOrderBy('movie.episodeId', 'ASC', 'NULLS LAST')
      .addOrderBy('movie.title', 'ASC')
      .skip((query.page - 1) * query.limit)
      .take(query.limit);

    const [items, total] = await qb.getManyAndCount();

    return {
      items: items.map(toMovieListItem),
      meta: {
        total,
        page: query.page,
        limit: query.limit,
        totalPages: total === 0 ? 0 : Math.ceil(total / query.limit),
      },
    };
  }
}
