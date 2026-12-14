import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { MovieEntity } from './domain/movie.entity';
import { SwapiClient } from './infrastructure/swapi.client';
import { SwapiSyncCron } from './infrastructure/swapi-sync.cron';
import { CreateMovieController } from './slices/create-movie/create-movie.controller';
import { CreateMovieHandler } from './slices/create-movie/create-movie.handler';
import { DeleteMovieController } from './slices/delete-movie/delete-movie.controller';
import { DeleteMovieHandler } from './slices/delete-movie/delete-movie.handler';
import { GetMovieController } from './slices/get-movie/get-movie.controller';
import { GetMovieHandler } from './slices/get-movie/get-movie.handler';
import { ListMoviesController } from './slices/list-movies/list-movies.controller';
import { ListMoviesHandler } from './slices/list-movies/list-movies.handler';
import { SyncSwapiController } from './slices/sync-swapi/sync-swapi.controller';
import { SyncSwapiHandler } from './slices/sync-swapi/sync-swapi.handler';
import { UpdateMovieController } from './slices/update-movie/update-movie.controller';
import { UpdateMovieHandler } from './slices/update-movie/update-movie.handler';

@Module({
  imports: [TypeOrmModule.forFeature([MovieEntity])],
  controllers: [
    ListMoviesController,
    SyncSwapiController,
    CreateMovieController,
    GetMovieController,
    UpdateMovieController,
    DeleteMovieController,
  ],
  providers: [
    SwapiClient,
    SwapiSyncCron,
    ListMoviesHandler,
    GetMovieHandler,
    CreateMovieHandler,
    UpdateMovieHandler,
    DeleteMovieHandler,
    SyncSwapiHandler,
  ],
})
export class MoviesModule {}
