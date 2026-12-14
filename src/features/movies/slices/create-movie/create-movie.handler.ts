import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { MediaType } from '../../domain/media-type.enum';
import { MovieEntity } from '../../domain/movie.entity';
import { MovieResponseDto } from '../movie-response.dto';
import { toMovieResponse } from '../movie-response.mapper';
import { CreateMovieCommand } from './create-movie.command';

@CommandHandler(CreateMovieCommand)
export class CreateMovieHandler implements ICommandHandler<CreateMovieCommand, MovieResponseDto> {
  constructor(
    @InjectRepository(MovieEntity)
    private readonly moviesRepository: Repository<MovieEntity>,
  ) {}

  async execute(command: CreateMovieCommand): Promise<MovieResponseDto> {
    const dto = command.payload;
    const type = dto.type ?? MediaType.MOVIE;
    const isMovie = type === MediaType.MOVIE;

    const movie = this.moviesRepository.create({
      type,
      externalId: null,
      swapiUrl: null,
      title: dto.title.trim(),
      description: dto.description ?? null,
      episodeId: isMovie ? (dto.episodeId ?? null) : null,
      openingCrawl: isMovie ? (dto.openingCrawl ?? null) : null,
      director: isMovie ? (dto.director ?? null) : null,
      producer: isMovie ? (dto.producer ?? null) : null,
      releaseDate: isMovie ? (dto.releaseDate ?? null) : null,
      presentation: isMovie ? null : (dto.presentation ?? null),
      continuity: dto.continuity ?? null,
      locallyModified: false,
    });

    const saved = await this.moviesRepository.save(movie);
    return toMovieResponse(saved);
  }
}
