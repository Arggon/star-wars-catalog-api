import { Mediator } from '../../../shared/cqrs/mediator.service';
import { MediaType } from '../domain/media-type.enum';
import { CreateMovieCommand } from './create-movie/create-movie.command';
import { CreateMovieController } from './create-movie/create-movie.controller';
import { DeleteMovieCommand } from './delete-movie/delete-movie.command';
import { DeleteMovieController } from './delete-movie/delete-movie.controller';
import { GetMovieController } from './get-movie/get-movie.controller';
import { GetMovieQuery } from './get-movie/get-movie.query';
import { ListMoviesController } from './list-movies/list-movies.controller';
import { ListMoviesQuery } from './list-movies/list-movies.query';
import { SyncSwapiCommand } from './sync-swapi/sync-swapi.command';
import { SyncSwapiController } from './sync-swapi/sync-swapi.controller';
import { SyncScope } from './sync-swapi/sync-swapi.dto';
import { UpdateMovieCommand } from './update-movie/update-movie.command';
import { UpdateMovieController } from './update-movie/update-movie.controller';

describe('Movies Vertical Slice Controllers', () => {
  let mediator: jest.Mocked<Mediator>;

  beforeEach(() => {
    mediator = {
      send: jest.fn().mockResolvedValue({}),
      query: jest.fn().mockResolvedValue({}),
    } as unknown as jest.Mocked<Mediator>;
  });

  it('ListMoviesController dispatches ListMoviesQuery via Mediator', async () => {
    const controller = new ListMoviesController(mediator);
    await controller.list({ page: 2, limit: 5, type: MediaType.SERIES, search: 'Andor' });

    expect(mediator.query).toHaveBeenCalledWith(
      new ListMoviesQuery(2, 5, MediaType.SERIES, 'Andor'),
    );
  });

  it('GetMovieController dispatches GetMovieQuery via Mediator', async () => {
    const controller = new GetMovieController(mediator);
    await controller.getById('11111111-1111-4111-8111-111111111111');

    expect(mediator.query).toHaveBeenCalledWith(
      new GetMovieQuery('11111111-1111-4111-8111-111111111111'),
    );
  });

  it('CreateMovieController dispatches CreateMovieCommand via Mediator', async () => {
    const controller = new CreateMovieController(mediator);
    const dto = { title: 'Ahsoka', type: MediaType.SERIES };
    await controller.create(dto);

    expect(mediator.send).toHaveBeenCalledWith(new CreateMovieCommand(dto));
  });

  it('UpdateMovieController dispatches UpdateMovieCommand via Mediator', async () => {
    const controller = new UpdateMovieController(mediator);
    const dto = { title: 'Updated' };
    await controller.update('11111111-1111-4111-8111-111111111111', dto);

    expect(mediator.send).toHaveBeenCalledWith(
      new UpdateMovieCommand('11111111-1111-4111-8111-111111111111', dto),
    );
  });

  it('DeleteMovieController dispatches DeleteMovieCommand via Mediator', async () => {
    const controller = new DeleteMovieController(mediator);
    await controller.delete('11111111-1111-4111-8111-111111111111');

    expect(mediator.send).toHaveBeenCalledWith(
      new DeleteMovieCommand('11111111-1111-4111-8111-111111111111'),
    );
  });

  it('SyncSwapiController dispatches SyncSwapiCommand via Mediator', async () => {
    const controller = new SyncSwapiController(mediator);
    await controller.sync({ scope: SyncScope.ALL });

    expect(mediator.send).toHaveBeenCalledWith(new SyncSwapiCommand(SyncScope.ALL));
  });
});
