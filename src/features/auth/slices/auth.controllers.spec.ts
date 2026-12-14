import { Mediator } from '../../../shared/cqrs/mediator.service';
import { LoginCommand } from './login/login.command';
import { LoginController } from './login/login.controller';
import { SignupCommand } from './signup/signup.command';
import { SignupController } from './signup/signup.controller';

describe('Auth Vertical Slice Controllers', () => {
  let mediator: jest.Mocked<Mediator>;

  beforeEach(() => {
    mediator = {
      send: jest.fn().mockResolvedValue({}),
      query: jest.fn().mockResolvedValue({}),
    } as unknown as jest.Mocked<Mediator>;
  });

  it('SignupController dispatches SignupCommand via Mediator', async () => {
    const controller = new SignupController(mediator);
    await controller.signup({
      email: 'leia@rebellion.org',
      name: 'Leia Organa',
      password: 'Password123!',
    });

    expect(mediator.send).toHaveBeenCalledWith(
      new SignupCommand('leia@rebellion.org', 'Leia Organa', 'Password123!'),
    );
  });

  it('LoginController dispatches LoginCommand via Mediator', async () => {
    const controller = new LoginController(mediator);
    await controller.login({
      email: 'leia@rebellion.org',
      password: 'Password123!',
    });

    expect(mediator.send).toHaveBeenCalledWith(
      new LoginCommand('leia@rebellion.org', 'Password123!'),
    );
  });
});
