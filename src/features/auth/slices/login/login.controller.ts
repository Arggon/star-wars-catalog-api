import { Body, Controller, HttpCode, HttpStatus, Post, UseGuards } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiTooManyRequestsResponse,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Mediator } from '../../../../shared/cqrs/mediator.service';
import { RateLimit, RateLimitGuard } from '../../../../shared/security/rate-limit.guard';
import { AuthResponseDto } from '../signup/signup.dto';
import { LoginCommand } from './login.command';
import { LoginDto } from './login.dto';

@ApiTags('Auth')
@Controller('auth')
export class LoginController {
  constructor(private readonly mediator: Mediator) {}

  @Post('login')
  @UseGuards(RateLimitGuard)
  @RateLimit({ limit: 10, windowMs: 60_000 })
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Authenticate user with email and password to obtain a JWT token' })
  @ApiOkResponse({ type: AuthResponseDto, description: 'Successfully authenticated' })
  @ApiBadRequestResponse({ description: 'Validation error' })
  @ApiUnauthorizedResponse({ description: 'Invalid credentials' })
  @ApiTooManyRequestsResponse({ description: 'Rate limit exceeded' })
  login(@Body() dto: LoginDto): Promise<AuthResponseDto> {
    return this.mediator.send(new LoginCommand(dto.email, dto.password));
  }
}
