import { UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Repository } from 'typeorm';
import { Role } from '../../../shared/security/roles.enum';
import { UserEntity } from '../domain/user.entity';
import { JwtStrategy } from './jwt.strategy';

describe('JwtStrategy', () => {
  const config = {
    getOrThrow: () => 'a-sufficiently-long-secret-value',
  } as unknown as ConfigService;
  let repo: jest.Mocked<Repository<UserEntity>>;
  let strategy: JwtStrategy;

  beforeEach(() => {
    repo = { findOne: jest.fn() } as unknown as jest.Mocked<Repository<UserEntity>>;
    strategy = new JwtStrategy(config, repo);
  });

  it('returns the live role from the database, not the token claim', async () => {
    repo.findOne.mockResolvedValue({ id: 'u1', email: 'a@b.dev', role: Role.USER } as UserEntity);
    await expect(
      strategy.validate({ sub: 'u1', email: 'a@b.dev', role: Role.ADMIN }),
    ).resolves.toEqual({ userId: 'u1', email: 'a@b.dev', role: Role.USER });
  });

  it('rejects tokens of deleted users', async () => {
    repo.findOne.mockResolvedValue(null);
    await expect(
      strategy.validate({ sub: 'gone', email: 'a@b.dev', role: Role.USER }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('rejects payloads without a subject', async () => {
    await expect(
      strategy.validate({ email: 'a@b.dev', role: Role.USER } as never),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(repo.findOne).not.toHaveBeenCalled();
  });
});
