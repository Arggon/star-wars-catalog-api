import { Injectable, Logger, OnApplicationBootstrap, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SchedulerRegistry } from '@nestjs/schedule';
import { CronJob } from 'cron';
import { NodeEnv } from '../../../shared/config/env.validation';
import { Mediator } from '../../../shared/cqrs/mediator.service';
import { SyncSwapiCommand } from '../slices/sync-swapi/sync-swapi.command';
import { SyncScope } from '../slices/sync-swapi/sync-swapi.dto';

const SWAPI_SYNC_JOB_NAME = 'swapi-v2-catalog-sync';

@Injectable()
export class SwapiSyncCron implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly logger = new Logger(SwapiSyncCron.name);
  private isRunning = false;

  constructor(
    private readonly mediator: Mediator,
    private readonly configService: ConfigService,
    private readonly schedulerRegistry: SchedulerRegistry,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    const nodeEnv = this.configService.get<NodeEnv>('NODE_ENV', NodeEnv.DEVELOPMENT);
    if (nodeEnv === NodeEnv.TEST) {
      return;
    }

    const cronExpression = this.configService.get<string>('SWAPI_SYNC_CRON', '0 0 */6 * * *');
    const job = new CronJob(cronExpression, () => {
      void this.runSync('scheduled');
    });

    this.schedulerRegistry.addCronJob(SWAPI_SYNC_JOB_NAME, job);
    job.start();
    this.logger.log(`Registered SWAPI v2 sync cron job (${cronExpression})`);

    const syncOnStartup = this.configService.get<boolean>('SWAPI_SYNC_ON_STARTUP', false);
    if (syncOnStartup) {
      void this.runSync('startup');
    }
  }

  onModuleDestroy(): void {
    if (this.schedulerRegistry.doesExist('cron', SWAPI_SYNC_JOB_NAME)) {
      const job = this.schedulerRegistry.getCronJob(SWAPI_SYNC_JOB_NAME);
      void job.stop();
      this.schedulerRegistry.deleteCronJob(SWAPI_SYNC_JOB_NAME);
    }
  }

  async runSync(trigger: 'scheduled' | 'startup'): Promise<void> {
    if (this.isRunning) {
      this.logger.warn(`Skipping ${trigger} SWAPI v2 sync: previous run still in progress`);
      return;
    }
    this.isRunning = true;
    try {
      this.logger.log(`Starting ${trigger} SWAPI v2 sync...`);
      const result = await this.mediator.send(new SyncSwapiCommand(SyncScope.ALL));
      this.logger.log(
        `Completed ${trigger} SWAPI v2 sync: ${result.syncedTotal} total (${result.movies.fetched} movies, ${result.series.fetched} series)`,
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.error(`Failed ${trigger} SWAPI v2 sync: ${message}`);
    } finally {
      this.isRunning = false;
    }
  }
}
