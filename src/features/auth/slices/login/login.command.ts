import { Command } from '@nestjs/cqrs';
import { AuthResponseDto } from '../signup/signup.dto';

export class LoginCommand extends Command<AuthResponseDto> {
  constructor(
    public readonly email: string,
    public readonly password: string,
  ) {
    super();
  }
}
