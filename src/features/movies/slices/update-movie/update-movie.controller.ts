import { Body, Controller, Param, ParseUUIDPipe, Patch } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import { Mediator } from '../../../../shared/cqrs/mediator.service';
import { Auth } from '../../../../shared/security/auth.decorator';
import { Role } from '../../../../shared/security/roles.enum';
import { MovieResponseDto } from '../movie-response.dto';
import { UpdateMovieCommand } from './update-movie.command';
import { UpdateMovieDto } from './update-movie.dto';

@ApiTags('Movies & Series')
@Controller('movies')
export class UpdateMovieController {
  constructor(private readonly mediator: Mediator) {}

  @Patch(':id')
  @Auth(Role.ADMIN)
  @ApiOperation({ summary: 'Update an existing movie or series (ADMIN only)' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ type: MovieResponseDto })
  @ApiBadRequestResponse({ description: 'Invalid UUID or validation error' })
  @ApiNotFoundResponse({ description: 'Movie or series not found' })
  @ApiConflictResponse({
    description: 'Conflict with existing movie or series type and externalId',
  })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateMovieDto,
  ): Promise<MovieResponseDto> {
    return this.mediator.send(new UpdateMovieCommand(id, dto));
  }
}
