import { NotFoundException } from '@nestjs/common';
import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { MediaType } from '../../domain/media-type.enum';
import { MovieEntity } from '../../domain/movie.entity';
import { MovieResponseDto } from '../movie-response.dto';
import { toMovieResponse } from '../movie-response.mapper';
import { UpdateMovieCommand } from './update-movie.command';

@CommandHandler(UpdateMovieCommand)
export class UpdateMovieHandler implements ICommandHandler<UpdateMovieCommand, MovieResponseDto> {
  constructor(
    @InjectRepository(MovieEntity)
    private readonly moviesRepository: Repository<MovieEntity>,
  ) {}

  async execute(command: UpdateMovieCommand): Promise<MovieResponseDto> {
    const movie = await this.moviesRepository.findOne({ where: { id: command.id } });
    if (!movie) {
      throw new NotFoundException(`Movie or series with id "${command.id}" was not found`);
    }

    const dto = command.payload;
    if (dto.type != null) movie.type = dto.type;
    if (dto.title != null) movie.title = dto.title.trim();
    if (dto.description !== undefined) movie.description = dto.description;
    if (dto.episodeId !== undefined) movie.episodeId = dto.episodeId;
    if (dto.openingCrawl !== undefined) movie.openingCrawl = dto.openingCrawl;
    if (dto.director !== undefined) movie.director = dto.director;
    if (dto.producer !== undefined) movie.producer = dto.producer;
    if (dto.releaseDate !== undefined) movie.releaseDate = dto.releaseDate;
    if (dto.presentation !== undefined) movie.presentation = dto.presentation;
    if (dto.continuity !== undefined) movie.continuity = dto.continuity;

    if (movie.type === MediaType.SERIES) {
      movie.episodeId = null;
      movie.openingCrawl = null;
      movie.director = null;
      movie.producer = null;
      movie.releaseDate = null;
    } else {
      movie.presentation = null;
    }
    movie.locallyModified = true;

    const saved = await this.moviesRepository.save(movie);
    return toMovieResponse(saved);
  }
}
