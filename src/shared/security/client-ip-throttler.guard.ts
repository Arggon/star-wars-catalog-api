import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import {
  InjectThrottlerOptions,
  InjectThrottlerStorage,
  ThrottlerGuard,
  ThrottlerModuleOptions,
  ThrottlerStorage,
} from '@nestjs/throttler';

@Injectable()
export class ClientIpThrottlerGuard extends ThrottlerGuard {
  constructor(
    @InjectThrottlerOptions()
    options: ThrottlerModuleOptions,
    @InjectThrottlerStorage()
    storageService: ThrottlerStorage,
    reflector: Reflector,
    private readonly config: ConfigService,
  ) {
    super(options, storageService, reflector);
  }

  protected async getTracker(req: Record<string, unknown>): Promise<string> {
    const isRender = (this.config.get<string>('RENDER') ?? process.env.RENDER) === 'true';
    if (isRender) {
      const headers = req.headers as Record<string, string | string[] | undefined> | undefined;
      const cfHeader = headers?.['cf-connecting-ip'];
      const cfIp = (Array.isArray(cfHeader) ? cfHeader[0] : cfHeader)?.trim();
      if (cfIp) {
        return cfIp;
      }
    }

    const socket = req.socket as { remoteAddress?: string } | undefined;
    return (req.ip as string | undefined) ?? socket?.remoteAddress ?? 'unknown';
  }

  protected async shouldSkip(): Promise<boolean> {
    const explicit = this.config.get<boolean | undefined>('AUTH_RATE_LIMIT_ENABLED');
    if (typeof explicit === 'boolean') {
      return !explicit;
    }
    return this.config.get<string>('NODE_ENV') === 'test';
  }
}
