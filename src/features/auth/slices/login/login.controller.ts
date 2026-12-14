import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Mediator } from '../../../../shared/cqrs/mediator.service';
import { AuthResponseDto } from '../signup/signup.dto';
import { LoginCommand } from './login.command';
import { LoginDto } from './login.dto';

@ApiTags('Auth')
@Controller('auth')
export class LoginController {
  constructor(private readonly mediator: Mediator) {}

  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Authenticate user with email and password to obtain a JWT token' })
  @ApiOkResponse({ type: AuthResponseDto, description: 'Successfully authenticated' })
  @ApiBadRequestResponse({ description: 'Validation error' })
  @ApiUnauthorizedResponse({ description: 'Invalid credentials' })
  login(@Body() dto: LoginDto): Promise<AuthResponseDto> {
    return this.mediator.send(new LoginCommand(dto.email, dto.password));
  }
}
