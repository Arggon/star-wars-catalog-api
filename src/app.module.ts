import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { ScheduleModule } from '@nestjs/schedule';
import { TypeOrmModule } from '@nestjs/typeorm';
import { MigrationRunnerService } from './database/migration-runner.service';
import { AuthModule } from './features/auth/auth.module';
import { MoviesModule } from './features/movies/movies.module';
import { buildDatabaseConfig } from './shared/config/database.config';
import { validateEnv } from './shared/config/env.validation';
import { MediatorModule } from './shared/cqrs/mediator.module';
import { HealthController } from './shared/http/health.controller';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      ignoreEnvFile: process.env.NODE_ENV === 'test',
      validate: validateEnv,
    }),
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: buildDatabaseConfig,
    }),
    ScheduleModule.forRoot(),
    MediatorModule,
    AuthModule,
    MoviesModule,
  ],
  controllers: [HealthController],
  providers: [MigrationRunnerService],
})
export class AppModule {}
