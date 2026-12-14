import { ConflictException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { Repository } from 'typeorm';
import { Role } from '../../../../shared/security/roles.enum';
import { UserEntity } from '../../domain/user.entity';
import { SignupCommand } from './signup.command';
import { SignupHandler } from './signup.handler';

describe('SignupHandler', () => {
  let usersRepository: jest.Mocked<Repository<UserEntity>>;
  let jwtService: jest.Mocked<JwtService>;
  let handler: SignupHandler;

  beforeEach(() => {
    usersRepository = {
      findOne: jest.fn(),
      create: jest.fn(),
      save: jest.fn(),
    } as unknown as jest.Mocked<Repository<UserEntity>>;

    jwtService = {
      signAsync: jest.fn(),
    } as unknown as jest.Mocked<JwtService>;

    handler = new SignupHandler(usersRepository, jwtService);
  });

  it('registers a new USER, hashes password, and returns a signed JWT', async () => {
    usersRepository.findOne.mockResolvedValue(null);
    usersRepository.create.mockImplementation((entity) => entity as UserEntity);
    usersRepository.save.mockImplementation(async (entity) => ({
      ...(entity as UserEntity),
      id: 'user-uuid-1',
    }));
    jwtService.signAsync.mockResolvedValue('signed-jwt-token');

    const result = await handler.execute(
      new SignupCommand('  Luke@Rebellion.org ', ' Luke Skywalker ', 'UseTheForce123!'),
    );

    expect(usersRepository.findOne).toHaveBeenCalledWith({
      where: { email: 'luke@rebellion.org' },
    });

    const createdPayload = usersRepository.create.mock.calls[0][0];
    expect(createdPayload.email).toBe('luke@rebellion.org');
    expect(createdPayload.name).toBe('Luke Skywalker');
    expect(createdPayload.role).toBe(Role.USER);
    expect(createdPayload.passwordHash).not.toBe('UseTheForce123!');
    await expect(
      bcrypt.compare('UseTheForce123!', createdPayload.passwordHash as string),
    ).resolves.toBe(true);

    expect(jwtService.signAsync).toHaveBeenCalledWith({
      sub: 'user-uuid-1',
      email: 'luke@rebellion.org',
      role: Role.USER,
    });
    expect(result).toEqual({
      accessToken: 'signed-jwt-token',
      user: {
        id: 'user-uuid-1',
        email: 'luke@rebellion.org',
        name: 'Luke Skywalker',
        role: Role.USER,
      },
    });
  });

  it('maps a unique violation race to ConflictException', async () => {
    usersRepository.findOne.mockResolvedValue(null);
    usersRepository.create.mockImplementation((entity) => entity as UserEntity);
    usersRepository.save.mockRejectedValue({ code: '23505' });

    await expect(
      handler.execute(new SignupCommand('luke@rebellion.org', 'Luke', 'UseTheForce123!')),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('throws ConflictException if email already exists', async () => {
    usersRepository.findOne.mockResolvedValue({
      id: 'existing-id',
      email: 'luke@rebellion.org',
    } as UserEntity);

    await expect(
      handler.execute(new SignupCommand('luke@rebellion.org', 'Luke', 'UseTheForce123!')),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(usersRepository.save).not.toHaveBeenCalled();
  });
});
