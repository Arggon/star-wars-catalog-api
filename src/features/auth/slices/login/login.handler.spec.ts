import { UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { Repository, SelectQueryBuilder } from 'typeorm';
import { Role } from '../../../../shared/security/roles.enum';
import { UserEntity } from '../../domain/user.entity';
import { LoginCommand } from './login.command';
import { LoginHandler } from './login.handler';

describe('LoginHandler', () => {
  let usersRepository: jest.Mocked<Repository<UserEntity>>;
  let queryBuilder: jest.Mocked<SelectQueryBuilder<UserEntity>>;
  let jwtService: jest.Mocked<JwtService>;
  let handler: LoginHandler;

  beforeEach(() => {
    queryBuilder = {
      addSelect: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      getOne: jest.fn(),
    } as unknown as jest.Mocked<SelectQueryBuilder<UserEntity>>;

    usersRepository = {
      createQueryBuilder: jest.fn().mockReturnValue(queryBuilder),
    } as unknown as jest.Mocked<Repository<UserEntity>>;

    jwtService = {
      signAsync: jest.fn(),
    } as unknown as jest.Mocked<JwtService>;

    handler = new LoginHandler(usersRepository, jwtService);
  });

  it('authenticates valid credentials and returns JWT token', async () => {
    const passwordHash = await bcrypt.hash('UseTheForce123!', 10);
    queryBuilder.getOne.mockResolvedValue({
      id: 'user-uuid-1',
      email: 'luke@rebellion.org',
      name: 'Luke Skywalker',
      role: Role.USER,
      passwordHash,
    } as UserEntity);
    jwtService.signAsync.mockResolvedValue('jwt-token');

    const result = await handler.execute(new LoginCommand('LUKE@rebellion.org', 'UseTheForce123!'));

    expect(queryBuilder.addSelect).toHaveBeenCalledWith('user.passwordHash');
    expect(result).toEqual({
      accessToken: 'jwt-token',
      user: {
        id: 'user-uuid-1',
        email: 'luke@rebellion.org',
        name: 'Luke Skywalker',
        role: Role.USER,
      },
    });
  });

  it('throws UnauthorizedException when user does not exist', async () => {
    queryBuilder.getOne.mockResolvedValue(null);

    await expect(
      handler.execute(new LoginCommand('ghost@rebellion.org', 'password123')),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('throws UnauthorizedException when password does not match', async () => {
    const passwordHash = await bcrypt.hash('CorrectPassword123!', 10);
    queryBuilder.getOne.mockResolvedValue({
      id: 'user-uuid-1',
      email: 'luke@rebellion.org',
      name: 'Luke Skywalker',
      role: Role.USER,
      passwordHash,
    } as UserEntity);

    await expect(
      handler.execute(new LoginCommand('luke@rebellion.org', 'WrongPassword')),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });
});
