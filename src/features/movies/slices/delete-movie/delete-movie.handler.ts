import { NotFoundException } from '@nestjs/common';
import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { MovieEntity } from '../../domain/movie.entity';
import { DeleteMovieCommand } from './delete-movie.command';

@CommandHandler(DeleteMovieCommand)
export class DeleteMovieHandler implements ICommandHandler<DeleteMovieCommand, void> {
  constructor(
    @InjectRepository(MovieEntity)
    private readonly moviesRepository: Repository<MovieEntity>,
  ) {}

  async execute(command: DeleteMovieCommand): Promise<void> {
    const result = await this.moviesRepository.softDelete({ id: command.id });
    if (!result.affected) {
      throw new NotFoundException(`Movie or series with id "${command.id}" was not found`);
    }
  }
}
