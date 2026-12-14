import { Body, Controller, Post, UseGuards } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiOperation,
  ApiTags,
  ApiTooManyRequestsResponse,
} from '@nestjs/swagger';
import { Mediator } from '../../../../shared/cqrs/mediator.service';
import { RateLimit, RateLimitGuard } from '../../../../shared/security/rate-limit.guard';
import { SignupCommand } from './signup.command';
import { AuthResponseDto, SignupDto } from './signup.dto';

@ApiTags('Auth')
@Controller('auth')
export class SignupController {
  constructor(private readonly mediator: Mediator) {}

  @Post('signup')
  @UseGuards(RateLimitGuard)
  @RateLimit({ limit: 5, windowMs: 60_000 })
  @ApiOperation({ summary: 'Register a new regular user and return a JWT access token' })
  @ApiCreatedResponse({ type: AuthResponseDto, description: 'User successfully registered' })
  @ApiBadRequestResponse({ description: 'Validation error' })
  @ApiConflictResponse({ description: 'Email is already registered' })
  @ApiTooManyRequestsResponse({ description: 'Rate limit exceeded' })
  signup(@Body() dto: SignupDto): Promise<AuthResponseDto> {
    return this.mediator.send(new SignupCommand(dto.email, dto.name, dto.password));
  }
}
