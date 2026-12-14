import { Injectable } from '@nestjs/common';
import { Command, CommandBus, ICommand, IQuery, Query, QueryBus } from '@nestjs/cqrs';

@Injectable()
export class Mediator {
  constructor(
    private readonly commandBus: CommandBus,
    private readonly queryBus: QueryBus,
  ) {}

  send<TResult>(command: Command<TResult>): Promise<TResult>;
  send<TCommand extends ICommand, TResult = unknown>(command: TCommand): Promise<TResult>;
  send(command: ICommand): Promise<unknown> {
    return this.commandBus.execute(command);
  }

  query<TResult>(query: Query<TResult>): Promise<TResult>;
  query<TQuery extends IQuery, TResult = unknown>(query: TQuery): Promise<TResult>;
  query(query: IQuery): Promise<unknown> {
    return this.queryBus.execute(query);
  }
}
