import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcryptjs';
import { Repository } from 'typeorm';
import { Role } from '../../../shared/security/roles.enum';
import { UserEntity } from '../domain/user.entity';

@Injectable()
export class AdminSeedService implements OnApplicationBootstrap {
  private readonly logger = new Logger(AdminSeedService.name);

  constructor(
    @InjectRepository(UserEntity)
    private readonly usersRepository: Repository<UserEntity>,
    private readonly configService: ConfigService,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    await this.seedAdminIfConfigured();
  }

  async seedAdminIfConfigured(): Promise<void> {
    const rawEmail = this.configService.get<string>('ADMIN_EMAIL');
    const password = this.configService.get<string>('ADMIN_PASSWORD');
    const name = this.configService.get<string>('ADMIN_NAME', 'Grand Moff Admin');

    if (!rawEmail || !password) {
      return;
    }

    const email = rawEmail.trim().toLowerCase();
    const existing = await this.usersRepository.findOne({ where: { email } });

    if (existing) {
      if (existing.role !== Role.ADMIN) {
        existing.role = Role.ADMIN;
        await this.usersRepository.save(existing);
        this.logger.log(`Promoted bootstrap user ${email} to ADMIN`);
      }
      return;
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const admin = this.usersRepository.create({
      email,
      name,
      passwordHash,
      role: Role.ADMIN,
    });

    await this.usersRepository.save(admin);
    this.logger.log(`Seeded bootstrap ADMIN user (${email})`);
  }
}
