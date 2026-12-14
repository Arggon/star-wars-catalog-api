import { ConflictException } from '@nestjs/common';
import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcryptjs';
import { Repository } from 'typeorm';
import { Role } from '../../../../shared/security/roles.enum';
import { UserEntity } from '../../domain/user.entity';
import { JwtPayload } from '../../infrastructure/jwt.strategy';
import { SignupCommand } from './signup.command';
import { AuthResponseDto } from './signup.dto';

@CommandHandler(SignupCommand)
export class SignupHandler implements ICommandHandler<SignupCommand, AuthResponseDto> {
  constructor(
    @InjectRepository(UserEntity)
    private readonly usersRepository: Repository<UserEntity>,
    private readonly jwtService: JwtService,
  ) {}

  async execute(command: SignupCommand): Promise<AuthResponseDto> {
    const normalizedEmail = command.email.trim().toLowerCase();
    const existing = await this.usersRepository.findOne({
      where: { email: normalizedEmail },
    });

    if (existing) {
      throw new ConflictException('Email is already registered');
    }

    const passwordHash = await bcrypt.hash(command.password, 10);
    const user = this.usersRepository.create({
      email: normalizedEmail,
      name: command.name.trim(),
      passwordHash,
      role: Role.USER,
    });

    let saved: UserEntity;
    try {
      saved = await this.usersRepository.save(user);
    } catch (error) {
      const candidate = error as { code?: string; driverError?: { code?: string } } | null;
      if (candidate?.code === '23505' || candidate?.driverError?.code === '23505') {
        throw new ConflictException('Email is already registered');
      }
      throw error;
    }
    const payload: JwtPayload = {
      sub: saved.id,
      email: saved.email,
      role: saved.role,
    };

    const accessToken = await this.jwtService.signAsync(payload);

    return {
      accessToken,
      user: {
        id: saved.id,
        email: saved.email,
        name: saved.name,
        role: saved.role,
      },
    };
  }
}
