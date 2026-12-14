import { Controller, Get, Optional, ServiceUnavailableException } from '@nestjs/common';
import {
  ApiOkResponse,
  ApiOperation,
  ApiServiceUnavailableResponse,
  ApiTags,
} from '@nestjs/swagger';
import { DataSource } from 'typeorm';

@ApiTags('Health')
@Controller('health')
export class HealthController {
  constructor(@Optional() private readonly dataSource?: DataSource) {}

  @Get()
  @ApiOperation({ summary: 'Service liveness check' })
  @ApiOkResponse({
    description: 'Service is alive',
    schema: {
      type: 'object',
      properties: {
        status: { type: 'string', example: 'ok' },
        timestamp: { type: 'string', format: 'date-time' },
      },
    },
  })
  check() {
    return {
      status: 'ok',
      timestamp: new Date().toISOString(),
    };
  }

  @Get('ready')
  @ApiOperation({ summary: 'Database readiness check (executes SELECT 1)' })
  @ApiOkResponse({
    description: 'Service and PostgreSQL connection are ready',
    schema: {
      type: 'object',
      properties: {
        status: { type: 'string', example: 'ok' },
        database: { type: 'string', example: 'up' },
        timestamp: { type: 'string', format: 'date-time' },
      },
    },
  })
  @ApiServiceUnavailableResponse({ description: 'PostgreSQL connection is unavailable' })
  async readiness() {
    const timestamp = new Date().toISOString();
    if (!this.dataSource?.isInitialized) {
      throw new ServiceUnavailableException({ status: 'error', database: 'down', timestamp });
    }

    try {
      await this.dataSource.query('SELECT 1');
      return { status: 'ok', database: 'up', timestamp };
    } catch {
      throw new ServiceUnavailableException({ status: 'error', database: 'down', timestamp });
    }
  }
}
