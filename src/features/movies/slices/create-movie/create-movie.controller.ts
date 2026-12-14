import { Body, Controller, Post } from '@nestjs/common';
import { ApiBadRequestResponse, ApiCreatedResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Mediator } from '../../../../shared/cqrs/mediator.service';
import { Auth } from '../../../../shared/security/auth.decorator';
import { Role } from '../../../../shared/security/roles.enum';
import { MovieResponseDto } from '../movie-response.dto';
import { CreateMovieCommand } from './create-movie.command';
import { CreateMovieDto } from './create-movie.dto';

@ApiTags('Movies & Series')
@Controller('movies')
export class CreateMovieController {
  constructor(private readonly mediator: Mediator) {}

  @Post()
  @Auth(Role.ADMIN)
  @ApiOperation({ summary: 'Create a new movie or series (ADMIN only)' })
  @ApiCreatedResponse({ type: MovieResponseDto })
  @ApiBadRequestResponse({ description: 'Validation error' })
  create(@Body() dto: CreateMovieDto): Promise<MovieResponseDto> {
    return this.mediator.send(new CreateMovieCommand(dto));
  }
}
