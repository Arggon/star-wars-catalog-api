import { Controller, HttpCode, HttpStatus, Post, Query } from '@nestjs/common';
import { ApiBadGatewayResponse, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Mediator } from '../../../../shared/cqrs/mediator.service';
import { Auth } from '../../../../shared/security/auth.decorator';
import { Role } from '../../../../shared/security/roles.enum';
import { SyncSwapiCommand } from './sync-swapi.command';
import { SyncSwapiQueryDto, SyncSwapiResponseDto } from './sync-swapi.dto';

@ApiTags('Movies & Series')
@Controller('movies')
export class SyncSwapiController {
  constructor(private readonly mediator: Mediator) {}

  @Post('sync')
  @HttpCode(HttpStatus.OK)
  @Auth(Role.ADMIN)
  @ApiOperation({
    summary: 'Synchronize Star Wars films and series from swapi.tech v2 (ADMIN only)',
  })
  @ApiOkResponse({ type: SyncSwapiResponseDto })
  @ApiBadGatewayResponse({ description: 'SWAPI v2 upstream error' })
  sync(@Query() query: SyncSwapiQueryDto): Promise<SyncSwapiResponseDto> {
    return this.mediator.send(new SyncSwapiCommand(query.scope));
  }
}
