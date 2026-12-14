import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional } from 'class-validator';

export enum SyncScope {
  ALL = 'all',
  FILMS = 'films',
  SERIES = 'series',
}

export class SyncSwapiQueryDto {
  @ApiPropertyOptional({
    enum: SyncScope,
    default: SyncScope.ALL,
    description: 'Which SWAPI v2 resource(s) to synchronize',
  })
  @IsEnum(SyncScope)
  @IsOptional()
  scope: SyncScope = SyncScope.ALL;
}

export class SyncResourceSummaryDto {
  @ApiProperty({ example: 11 })
  fetched!: number;

  @ApiProperty({ example: 11 })
  created!: number;

  @ApiProperty({ example: 0 })
  updated!: number;

  @ApiProperty({ example: 0 })
  skipped!: number;
}

export class SyncSwapiResponseDto {
  @ApiProperty({ enum: SyncScope, example: SyncScope.ALL })
  scope!: SyncScope;

  @ApiProperty({ example: 28 })
  syncedTotal!: number;

  @ApiProperty({ type: SyncResourceSummaryDto })
  movies!: SyncResourceSummaryDto;

  @ApiProperty({ type: SyncResourceSummaryDto })
  series!: SyncResourceSummaryDto;

  @ApiProperty({ format: 'date-time' })
  syncedAt!: string;
}
