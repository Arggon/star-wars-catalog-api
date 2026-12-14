import { ArgumentsHost, HttpStatus } from '@nestjs/common';
import { QueryFailedError } from 'typeorm';
import { PostgresExceptionFilter } from './postgres-exception.filter';

describe('PostgresExceptionFilter', () => {
  let filter: PostgresExceptionFilter;
  let statusMock: jest.Mock;
  let jsonMock: jest.Mock;
  let host: ArgumentsHost;

  beforeEach(() => {
    filter = new PostgresExceptionFilter();
    jsonMock = jest.fn();
    statusMock = jest.fn().mockReturnValue({ json: jsonMock });
    host = {
      switchToHttp: () => ({
        getResponse: () => ({ status: statusMock }),
      }),
    } as unknown as ArgumentsHost;
  });

  const makeQueryError = (driverError: Record<string, unknown>) =>
    new QueryFailedError('INSERT INTO ...', [], Object.assign(new Error('db err'), driverError));

  it('maps UQ_users_email unique violation to 409 Conflict', () => {
    filter.catch(makeQueryError({ code: '23505', constraint: 'UQ_users_email' }), host);

    expect(statusMock).toHaveBeenCalledWith(HttpStatus.CONFLICT);
    expect(jsonMock).toHaveBeenCalledWith({
      statusCode: HttpStatus.CONFLICT,
      message: 'Email is already registered',
      error: 'Conflict',
    });
  });

  it('maps UQ_movies_type_external_id unique violation to 409 Conflict', () => {
    filter.catch(makeQueryError({ code: '23505', constraint: 'UQ_movies_type_external_id' }), host);

    expect(statusMock).toHaveBeenCalledWith(HttpStatus.CONFLICT);
    expect(jsonMock).toHaveBeenCalledWith({
      statusCode: HttpStatus.CONFLICT,
      message: 'A movie or series with the same type and externalId already exists',
      error: 'Conflict',
    });
  });

  it('maps unknown unique constraint to generic 409 Conflict', () => {
    filter.catch(makeQueryError({ code: '23505', constraint: 'UQ_other' }), host);

    expect(statusMock).toHaveBeenCalledWith(HttpStatus.CONFLICT);
    expect(jsonMock).toHaveBeenCalledWith({
      statusCode: HttpStatus.CONFLICT,
      message: 'Resource already exists',
      error: 'Conflict',
    });
  });

  it('maps other QueryFailedError instances to 500 without leaking SQL details', () => {
    filter.catch(makeQueryError({ code: '22P02' }), host);

    expect(statusMock).toHaveBeenCalledWith(HttpStatus.INTERNAL_SERVER_ERROR);
    expect(jsonMock).toHaveBeenCalledWith({
      statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
      message: 'Internal server error',
    });
  });
});
