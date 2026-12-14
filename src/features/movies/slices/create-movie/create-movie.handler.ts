import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { MediaType } from '../../domain/media-type.enum';
import { MovieEntity } from '../../domain/movie.entity';
import { MovieResponseDto } from '../movie-response.dto';
import { CreateMovieCommand } from './create-movie.command';

@CommandHandler(CreateMovieCommand)
export class CreateMovieHandler implements ICommandHandler<CreateMovieCommand, MovieResponseDto> {
  constructor(
    @InjectRepository(MovieEntity)
    private readonly moviesRepository: Repository<MovieEntity>,
  ) {}

  async execute(command: CreateMovieCommand): Promise<MovieResponseDto> {
    const dto = command.payload;
    const movie = this.moviesRepository.create({
      type: dto.type ?? MediaType.MOVIE,
      externalId: null,
      swapiUrl: null,
      title: dto.title.trim(),
      description: dto.description ?? null,
      episodeId: dto.episodeId ?? null,
      openingCrawl: dto.openingCrawl ?? null,
      director: dto.director ?? null,
      producer: dto.producer ?? null,
      releaseDate: dto.releaseDate ?? null,
      creators: dto.creators ?? null,
      presentation: dto.presentation ?? null,
      firstAirDate: dto.firstAirDate ?? null,
      lastAirDate: dto.lastAirDate ?? null,
      continuity: dto.continuity ?? null,
    });

    return this.moviesRepository.save(movie);
  }
}
