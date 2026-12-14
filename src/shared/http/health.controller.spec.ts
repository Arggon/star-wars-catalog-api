import { ServiceUnavailableException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { HealthController } from './health.controller';

describe('HealthController', () => {
  it('returns liveness status without touching the database', () => {
    const controller = new HealthController();
    expect(controller.check()).toMatchObject({ status: 'ok' });
  });

  it('returns readiness ok when SELECT 1 succeeds', async () => {
    const dataSource = {
      isInitialized: true,
      query: jest.fn().mockResolvedValue([{ '?column?': 1 }]),
    } as unknown as DataSource;
    const controller = new HealthController(dataSource);

    await expect(controller.readiness()).resolves.toMatchObject({
      status: 'ok',
      database: 'up',
    });
    expect(dataSource.query).toHaveBeenCalledWith('SELECT 1');
  });

  it('throws 503 ServiceUnavailableException when DataSource is uninitialized or fails', async () => {
    await expect(new HealthController().readiness()).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );

    const failing = {
      isInitialized: true,
      query: jest.fn().mockRejectedValue(new Error('conn refused')),
    } as unknown as DataSource;
    await expect(new HealthController(failing).readiness()).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });
});
