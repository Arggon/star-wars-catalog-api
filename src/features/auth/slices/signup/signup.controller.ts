import { Body, Controller, Post, UseGuards } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiOperation,
  ApiTags,
  ApiTooManyRequestsResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { Mediator } from '../../../../shared/cqrs/mediator.service';
import { ClientIpThrottlerGuard } from '../../../../shared/security/client-ip-throttler.guard';
import { SignupCommand } from './signup.command';
import { AuthResponseDto, SignupDto } from './signup.dto';

@ApiTags('Auth')
@Controller('auth')
export class SignupController {
  constructor(private readonly mediator: Mediator) {}

  @Post('signup')
  @UseGuards(ClientIpThrottlerGuard)
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @ApiOperation({ summary: 'Register a new regular user and return a JWT access token' })
  @ApiCreatedResponse({ type: AuthResponseDto, description: 'User successfully registered' })
  @ApiBadRequestResponse({ description: 'Validation error' })
  @ApiConflictResponse({ description: 'Email is already registered' })
  @ApiTooManyRequestsResponse({ description: 'Rate limit exceeded' })
  signup(@Body() dto: SignupDto): Promise<AuthResponseDto> {
    return this.mediator.send(new SignupCommand(dto.email, dto.name, dto.password));
  }
}
