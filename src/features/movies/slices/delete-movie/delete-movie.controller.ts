import { Controller, Delete, HttpCode, HttpStatus, Param, ParseUUIDPipe } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import { Mediator } from '../../../../shared/cqrs/mediator.service';
import { Auth } from '../../../../shared/security/auth.decorator';
import { Role } from '../../../../shared/security/roles.enum';
import { DeleteMovieCommand } from './delete-movie.command';

@ApiTags('Movies & Series')
@Controller('movies')
export class DeleteMovieController {
  constructor(private readonly mediator: Mediator) {}

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Auth(Role.ADMIN)
  @ApiOperation({ summary: 'Delete a movie or series by ID (ADMIN only)' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiNoContentResponse({ description: 'Movie or series deleted' })
  @ApiBadRequestResponse({ description: 'Invalid UUID format' })
  @ApiNotFoundResponse({ description: 'Movie or series not found' })
  delete(@Param('id', ParseUUIDPipe) id: string): Promise<void> {
    return this.mediator.send(new DeleteMovieCommand(id));
  }
}
