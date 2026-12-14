import { Controller, Get, Query } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Mediator } from '../../../../shared/cqrs/mediator.service';
import { ListMoviesQueryDto, PaginatedMoviesResponseDto } from './list-movies.dto';
import { ListMoviesQuery } from './list-movies.query';

@ApiTags('Movies & Series')
@Controller('movies')
export class ListMoviesController {
  constructor(private readonly mediator: Mediator) {}

  @Get()
  @ApiOperation({ summary: 'List movies and series (public, paginated, filterable)' })
  @ApiOkResponse({ type: PaginatedMoviesResponseDto })
  list(@Query() query: ListMoviesQueryDto): Promise<PaginatedMoviesResponseDto> {
    return this.mediator.query(
      new ListMoviesQuery(query.page, query.limit, query.type, query.search),
    );
  }
}
