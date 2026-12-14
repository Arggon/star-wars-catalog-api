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
      syncedTotal:
        moviesSummary.created +
        moviesSummary.updated +
        seriesSummary.created +
        seriesSummary.updated,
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
      return { fetched: 0, created: 0, updated: 0, skipped: 0 };
    }

    const externalIds = items.map((item) => item.externalId);
    const existing = await this.moviesRepository.find({
      where: { type, externalId: In(externalIds) },
      withDeleted: true,
      select: ['id', 'externalId', 'locallyModified', 'deletedAt'],
    });
    const existingById = new Map(existing.map((row) => [row.externalId, row]));

    const toUpsert: NormalizedMediaItem[] = [];
    let created = 0;
    let updated = 0;
    let skipped = 0;

    for (const item of items) {
      const current = existingById.get(item.externalId);
      if (current && (current.locallyModified || current.deletedAt != null)) {
        skipped += 1;
        continue;
      }
      toUpsert.push(item);
      if (current) {
        updated += 1;
      } else {
        created += 1;
      }
    }

    if (toUpsert.length > 0) {
      await this.moviesRepository.upsert(toUpsert, {
        conflictPaths: ['type', 'externalId'],
        skipUpdateIfNoValuesChanged: true,
      });
    }

    return {
      fetched: items.length,
      created,
      updated,
      skipped,
    };
  }
}
