import { NotFoundException } from '@nestjs/common';
import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { MovieEntity } from '../../domain/movie.entity';
import { MovieResponseDto } from '../movie-response.dto';
import { toMovieResponse } from '../movie-response.mapper';
import { GetMovieQuery } from './get-movie.query';

@QueryHandler(GetMovieQuery)
export class GetMovieHandler implements IQueryHandler<GetMovieQuery, MovieResponseDto> {
  constructor(
    @InjectRepository(MovieEntity)
    private readonly moviesRepository: Repository<MovieEntity>,
  ) {}

  async execute(query: GetMovieQuery): Promise<MovieResponseDto> {
    const movie = await this.moviesRepository.findOne({ where: { id: query.id } });
    if (!movie) {
      throw new NotFoundException(`Movie or series with id "${query.id}" was not found`);
    }
    return toMovieResponse(movie);
  }
}
