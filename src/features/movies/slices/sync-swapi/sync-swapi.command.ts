import { Command } from '@nestjs/cqrs';
import { SyncScope, SyncSwapiResponseDto } from './sync-swapi.dto';

export class SyncSwapiCommand extends Command<SyncSwapiResponseDto> {
  constructor(public readonly scope: SyncScope = SyncScope.ALL) {
    super();
  }
}
