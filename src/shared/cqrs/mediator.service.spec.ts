import { Command, CommandBus, Query, QueryBus } from '@nestjs/cqrs';
import { Mediator } from './mediator.service';

class SampleCommand extends Command<string> {}
class SampleQuery extends Query<number> {}

describe('Mediator', () => {
  let commandBus: jest.Mocked<CommandBus>;
  let queryBus: jest.Mocked<QueryBus>;
  let mediator: Mediator;

  beforeEach(() => {
    commandBus = { execute: jest.fn() } as unknown as jest.Mocked<CommandBus>;
    queryBus = { execute: jest.fn() } as unknown as jest.Mocked<QueryBus>;
    mediator = new Mediator(commandBus, queryBus);
  });

  it('dispatches commands through CommandBus', async () => {
    const command = new SampleCommand();
    commandBus.execute.mockResolvedValue('ok');

    const result = await mediator.send(command);

    expect(commandBus.execute).toHaveBeenCalledWith(command);
    expect(result).toBe('ok');
  });

  it('dispatches queries through QueryBus', async () => {
    const query = new SampleQuery();
    queryBus.execute.mockResolvedValue(42);

    const result = await mediator.query(query);

    expect(queryBus.execute).toHaveBeenCalledWith(query);
    expect(result).toBe(42);
  });
});
