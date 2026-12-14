import { Body, Controller, HttpCode, HttpStatus, Post, UseGuards } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiTooManyRequestsResponse,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { Mediator } from '../../../../shared/cqrs/mediator.service';
import { ClientIpThrottlerGuard } from '../../../../shared/security/client-ip-throttler.guard';
import { AuthResponseDto } from '../signup/signup.dto';
import { LoginCommand } from './login.command';
import { LoginDto } from './login.dto';

@ApiTags('Auth')
@Controller('auth')
export class LoginController {
  constructor(private readonly mediator: Mediator) {}

  @Post('login')
  @UseGuards(ClientIpThrottlerGuard)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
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
