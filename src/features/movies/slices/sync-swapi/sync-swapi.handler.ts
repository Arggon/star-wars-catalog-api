import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { MediaType } from '../../domain/media-type.enum';
import { MovieEntity } from '../../domain/movie.entity';
import { SwapiClient } from '../../infrastructure/swapi.client';
import { NormalizedMediaItem } from '../../infrastructure/swapi.types';
import { SyncSwapiCommand } from './sync-swapi.command';
import { SyncResourceSummaryDto, SyncScope, SyncSwapiResponseDto } from './sync-swapi.dto';

@CommandHandler(SyncSwapiCommand)
export class SyncSwapiHandler implements ICommandHandler<SyncSwapiCommand, SyncSwapiResponseDto> {
  constructor(
    @InjectRepository(MovieEntity)
    private readonly moviesRepository: Repository<MovieEntity>,
    private readonly swapiClient: SwapiClient,
  ) {}

  async execute(command: SyncSwapiCommand): Promise<SyncSwapiResponseDto> {
    const shouldSyncFilms = command.scope === SyncScope.ALL || command.scope === SyncScope.FILMS;
    const shouldSyncSeries = command.scope === SyncScope.ALL || command.scope === SyncScope.SERIES;

    const [films, series] = await Promise.all([
      shouldSyncFilms ? this.swapiClient.fetchFilms() : Promise.resolve([]),
      shouldSyncSeries ? this.swapiClient.fetchSeries() : Promise.resolve([]),
    ]);

    const moviesSummary = await this.upsertBatch(MediaType.MOVIE, films);
    const seriesSummary = await this.upsertBatch(MediaType.SERIES, series);

    return {
      scope: command.scope,
      syncedTotal: moviesSummary.fetched + seriesSummary.fetched,
      movies: moviesSummary,
      series: seriesSummary,
      syncedAt: new Date().toISOString(),
    };
  }

  private async upsertBatch(
    type: MediaType,
    rawItems: NormalizedMediaItem[],
  ): Promise<SyncResourceSummaryDto> {
    const items = [...new Map(rawItems.map((item) => [item.externalId, item])).values()];
    if (items.length === 0) {
      return { fetched: 0, created: 0, updated: 0 };
    }

    const externalIds = items.map((item) => item.externalId);
    const existing = await this.moviesRepository.find({
      where: { type, externalId: In(externalIds) },
      select: ['id', 'externalId'],
    });
    const existingIds = new Set(existing.map((row) => row.externalId));

    await this.moviesRepository.upsert(items, {
      conflictPaths: ['type', 'externalId'],
      skipUpdateIfNoValuesChanged: true,
    });

    const updated = items.filter((item) => existingIds.has(item.externalId)).length;
    const created = items.length - updated;

    return {
      fetched: items.length,
      created,
      updated,
    };
  }
}
