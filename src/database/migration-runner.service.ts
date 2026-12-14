import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DataSource } from 'typeorm';
import { NodeEnv } from '../shared/config/env.validation';

const MIGRATION_ADVISORY_LOCK_ID = 74839201;

@Injectable()
export class MigrationRunnerService implements OnModuleInit {
  private readonly logger = new Logger(MigrationRunnerService.name);

  constructor(
    private readonly dataSource: DataSource,
    private readonly configService: ConfigService,
  ) {}

  async onModuleInit(): Promise<void> {
    await this.runIfEnabled();
  }

  async runIfEnabled(): Promise<void> {
    const explicit = this.configService.get<boolean | undefined>('DATABASE_RUN_MIGRATIONS');
    const synchronize = this.configService.get<boolean>('DATABASE_SYNCHRONIZE', false);
    const nodeEnv = this.configService.get<string>('NODE_ENV', NodeEnv.DEVELOPMENT);

    const shouldRun = explicit ?? (!synchronize && nodeEnv !== NodeEnv.TEST);
    if (!shouldRun) {
      return;
    }

    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.query('SELECT pg_advisory_lock($1)', [MIGRATION_ADVISORY_LOCK_ID]);

    try {
      const executed = await this.dataSource.runMigrations();
      if (executed.length > 0) {
        this.logger.log(`Applied ${executed.length} pending database migration(s)`);
      }
    } finally {
      try {
        await queryRunner.query('SELECT pg_advisory_unlock($1)', [MIGRATION_ADVISORY_LOCK_ID]);
      } finally {
        await queryRunner.release();
      }
    }
  }
}
