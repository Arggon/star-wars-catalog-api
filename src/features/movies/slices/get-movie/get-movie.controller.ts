import { Controller, Get, Param, ParseUUIDPipe } from '@nestjs/common';
import {
  ApiBadRequestResponse,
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
import { GetMovieQuery } from './get-movie.query';

@ApiTags('Movies & Series')
@Controller('movies')
export class GetMovieController {
  constructor(private readonly mediator: Mediator) {}

  @Get(':id')
  @Auth(Role.USER, Role.ADMIN)
  @ApiOperation({
    summary: 'Get full details of a movie or series by ID (authenticated USER or ADMIN)',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ type: MovieResponseDto })
  @ApiBadRequestResponse({ description: 'Invalid UUID format' })
  @ApiNotFoundResponse({ description: 'Movie or series not found' })
  getById(@Param('id', ParseUUIDPipe) id: string): Promise<MovieResponseDto> {
    return this.mediator.query(new GetMovieQuery(id));
  }
}
