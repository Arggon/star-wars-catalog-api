import { ConfigService } from '@nestjs/config';
import { SchedulerRegistry } from '@nestjs/schedule';
import { NodeEnv } from '../../../shared/config/env.validation';
import { Mediator } from '../../../shared/cqrs/mediator.service';
import { SyncSwapiCommand } from '../slices/sync-swapi/sync-swapi.command';
import { SyncScope } from '../slices/sync-swapi/sync-swapi.dto';
import { SwapiSyncCron } from './swapi-sync.cron';

describe('SwapiSyncCron', () => {
  let mediator: jest.Mocked<Mediator>;
  let schedulerRegistry: jest.Mocked<SchedulerRegistry>;

  const makeConfig = (values: Record<string, unknown>): ConfigService =>
    ({
      get: jest.fn((key: string, defaultValue?: unknown) =>
        key in values ? values[key] : defaultValue,
      ),
    }) as unknown as ConfigService;

  beforeEach(() => {
    mediator = {
      send: jest.fn().mockResolvedValue({
        scope: SyncScope.ALL,
        syncedTotal: 28,
        movies: { fetched: 11, created: 11, updated: 0, skipped: 0 },
        series: { fetched: 17, created: 17, updated: 0, skipped: 0 },
        syncedAt: new Date().toISOString(),
      }),
      query: jest.fn(),
    } as unknown as jest.Mocked<Mediator>;

    schedulerRegistry = {
      addCronJob: jest.fn(),
      doesExist: jest.fn().mockReturnValue(false),
      getCronJob: jest.fn(),
      deleteCronJob: jest.fn(),
    } as unknown as jest.Mocked<SchedulerRegistry>;
  });

  it('skips cron registration in TEST environment', async () => {
    const cron = new SwapiSyncCron(
      mediator,
      makeConfig({ NODE_ENV: NodeEnv.TEST }),
      schedulerRegistry,
    );

    await cron.onApplicationBootstrap();

    expect(schedulerRegistry.addCronJob).not.toHaveBeenCalled();
  });

  it('registers cron job in non-test environments and dispatches SyncSwapiCommand via Mediator', async () => {
    const cron = new SwapiSyncCron(
      mediator,
      makeConfig({
        NODE_ENV: NodeEnv.DEVELOPMENT,
        SWAPI_SYNC_CRON: '0 0 */6 * * *',
        SWAPI_SYNC_ON_STARTUP: false,
      }),
      schedulerRegistry,
    );

    await cron.onApplicationBootstrap();

    expect(schedulerRegistry.addCronJob).toHaveBeenCalledTimes(1);
    const registeredJob = schedulerRegistry.addCronJob.mock.calls[0][1];
    await registeredJob.stop();

    await cron.runSync('scheduled');
    expect(mediator.send).toHaveBeenCalledWith(new SyncSwapiCommand(SyncScope.ALL));
  });

  it('skips overlapping runs', async () => {
    let release!: () => void;
    mediator.send.mockReturnValue(
      new Promise((resolve) => {
        release = () =>
          resolve({
            scope: SyncScope.ALL,
            syncedTotal: 0,
            movies: { fetched: 0, created: 0, updated: 0, skipped: 0 },
            series: { fetched: 0, created: 0, updated: 0, skipped: 0 },
            syncedAt: '',
          });
      }) as never,
    );
    const cron = new SwapiSyncCron(mediator, makeConfig({}), schedulerRegistry);

    const first = cron.runSync('scheduled');
    await cron.runSync('startup');
    expect(mediator.send).toHaveBeenCalledTimes(1);

    release();
    await first;
    await cron.runSync('scheduled');
    expect(mediator.send).toHaveBeenCalledTimes(2);
  });
});
