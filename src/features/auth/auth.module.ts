import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { TypeOrmModule } from '@nestjs/typeorm';
import type { StringValue } from 'ms';
import { RateLimitGuard } from '../../shared/security/rate-limit.guard';
import { UserEntity } from './domain/user.entity';
import { AdminSeedService } from './infrastructure/admin-seed.service';
import { JwtStrategy } from './infrastructure/jwt.strategy';
import { LoginController } from './slices/login/login.controller';
import { LoginHandler } from './slices/login/login.handler';
import { SignupController } from './slices/signup/signup.controller';
import { SignupHandler } from './slices/signup/signup.handler';

@Module({
  imports: [
    TypeOrmModule.forFeature([UserEntity]),
    PassportModule.register({ defaultStrategy: 'jwt' }),
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: config.getOrThrow<string>('JWT_SECRET'),
        signOptions: {
          algorithm: 'HS256' as const,
          expiresIn: config.get<string>('JWT_EXPIRES_IN', '1h') as StringValue,
        },
      }),
    }),
  ],
  controllers: [SignupController, LoginController],
  providers: [JwtStrategy, AdminSeedService, SignupHandler, LoginHandler, RateLimitGuard],
  exports: [JwtModule, PassportModule],
})
export class AuthModule {}
