import { Command } from '@nestjs/cqrs';
import { AuthResponseDto } from './signup.dto';

export class SignupCommand extends Command<AuthResponseDto> {
  constructor(
    public readonly email: string,
    public readonly name: string,
    public readonly password: string,
  ) {
    super();
  }
}
