import { ConfigService } from '@nestjs/config';
import { Repository } from 'typeorm';
import { Role } from '../../../shared/security/roles.enum';
import { UserEntity } from '../domain/user.entity';
import { AdminSeedService } from './admin-seed.service';

describe('AdminSeedService', () => {
  let usersRepository: jest.Mocked<Repository<UserEntity>>;

  const makeConfig = (values: Record<string, string | undefined>): ConfigService =>
    ({
      get: jest.fn((key: string, defaultValue?: unknown) => values[key] ?? defaultValue),
    }) as unknown as ConfigService;

  beforeEach(() => {
    usersRepository = {
      findOne: jest.fn(),
      create: jest.fn((entity) => entity as UserEntity),
      save: jest.fn(async (entity) => entity as UserEntity),
    } as unknown as jest.Mocked<Repository<UserEntity>>;
  });

  it('does nothing when ADMIN_EMAIL or ADMIN_PASSWORD is not configured', async () => {
    const service = new AdminSeedService(usersRepository, makeConfig({}));

    await service.seedAdminIfConfigured();

    expect(usersRepository.findOne).not.toHaveBeenCalled();
    expect(usersRepository.save).not.toHaveBeenCalled();
  });

  it('creates an ADMIN account when not yet present', async () => {
    usersRepository.findOne.mockResolvedValue(null);
    const service = new AdminSeedService(
      usersRepository,
      makeConfig({
        ADMIN_EMAIL: 'Admin@StarWars.dev',
        ADMIN_PASSWORD: 'AdminPassword123!',
        ADMIN_NAME: 'Grand Moff Admin',
      }),
    );

    await service.seedAdminIfConfigured();

    expect(usersRepository.save).toHaveBeenCalledWith(
      expect.objectContaining({
        email: 'admin@starwars.dev',
        name: 'Grand Moff Admin',
        role: Role.ADMIN,
      }),
    );
  });

  it('does not promote an existing non-admin user', async () => {
    usersRepository.findOne.mockResolvedValue({
      id: '2',
      email: 'admin@starwars.dev',
      role: Role.USER,
    } as UserEntity);
    const service = new AdminSeedService(
      usersRepository,
      makeConfig({ ADMIN_EMAIL: 'admin@starwars.dev', ADMIN_PASSWORD: 'AdminPassword123!' }),
    );

    await service.seedAdminIfConfigured();

    expect(usersRepository.save).not.toHaveBeenCalled();
  });

  it('tolerates a concurrent seed (unique violation)', async () => {
    usersRepository.findOne.mockResolvedValue(null);
    usersRepository.save.mockRejectedValue({ code: '23505' });
    const service = new AdminSeedService(
      usersRepository,
      makeConfig({ ADMIN_EMAIL: 'admin@starwars.dev', ADMIN_PASSWORD: 'AdminPassword123!' }),
    );

    await expect(service.seedAdminIfConfigured()).resolves.toBeUndefined();
  });

  it('is idempotent when ADMIN user already exists', async () => {
    usersRepository.findOne.mockResolvedValue({
      id: '1',
      email: 'admin@starwars.dev',
      role: Role.ADMIN,
    } as UserEntity);
    const service = new AdminSeedService(
      usersRepository,
      makeConfig({
        ADMIN_EMAIL: 'admin@starwars.dev',
        ADMIN_PASSWORD: 'AdminPassword123!',
      }),
    );

    await service.seedAdminIfConfigured();

    expect(usersRepository.save).not.toHaveBeenCalled();
  });
});
