import { ArgumentsHost, Catch, ExceptionFilter, HttpStatus, Logger } from '@nestjs/common';
import { QueryFailedError } from 'typeorm';
import { getPostgresConstraint, isPostgresUniqueViolation } from '../database/postgres-error.util';

const CONSTRAINT_MESSAGES: Record<string, string> = {
  UQ_users_email: 'Email is already registered',
  UQ_movies_type_external_id: 'A movie or series with the same type and externalId already exists',
};

interface HttpResponseLike {
  status(code: number): { json(body: Record<string, unknown>): void };
}

@Catch(QueryFailedError)
export class PostgresExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(PostgresExceptionFilter.name);

  catch(exception: QueryFailedError, host: ArgumentsHost): void {
    const response = host.switchToHttp().getResponse<HttpResponseLike>();

    if (isPostgresUniqueViolation(exception)) {
      const constraint = getPostgresConstraint(exception);
      const message =
        (constraint ? CONSTRAINT_MESSAGES[constraint] : undefined) ?? 'Resource already exists';
      response.status(HttpStatus.CONFLICT).json({
        statusCode: HttpStatus.CONFLICT,
        message,
        error: 'Conflict',
      });
      return;
    }

    this.logger.error(`Database query failed: ${exception.message}`);
    response.status(HttpStatus.INTERNAL_SERVER_ERROR).json({
      statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
      message: 'Internal server error',
    });
  }
}
