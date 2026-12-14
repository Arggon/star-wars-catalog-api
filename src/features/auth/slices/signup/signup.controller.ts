import { Body, Controller, Post } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { Mediator } from '../../../../shared/cqrs/mediator.service';
import { SignupCommand } from './signup.command';
import { AuthResponseDto, SignupDto } from './signup.dto';

@ApiTags('Auth')
@Controller('auth')
export class SignupController {
  constructor(private readonly mediator: Mediator) {}

  @Post('signup')
  @ApiOperation({ summary: 'Register a new regular user and return a JWT access token' })
  @ApiCreatedResponse({ type: AuthResponseDto, description: 'User successfully registered' })
  @ApiBadRequestResponse({ description: 'Validation error' })
  @ApiConflictResponse({ description: 'Email is already registered' })
  signup(@Body() dto: SignupDto): Promise<AuthResponseDto> {
    return this.mediator.send(new SignupCommand(dto.email, dto.name, dto.password));
  }
}
