import {
  CanActivate,
  ExecutionContext,
  HttpException,
  HttpStatus,
  Injectable,
  SetMetadata,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';

export interface RateLimitOptions {
  limit: number;
  windowMs: number;
}

export const RATE_LIMIT_KEY = 'rate_limit';
export const RateLimit = (options: RateLimitOptions) => SetMetadata(RATE_LIMIT_KEY, options);

const MAX_ENTRIES = 10_000;

interface Bucket {
  count: number;
  resetAt: number;
}

interface RequestLike {
  ip?: string;
  method: string;
  baseUrl?: string;
  path?: string;
  headers?: Record<string, string | string[] | undefined>;
  socket?: { remoteAddress?: string };
}

interface ResponseLike {
  setHeader(name: string, value: string | number): void;
}

@Injectable()
export class RateLimitGuard implements CanActivate {
  private readonly buckets = new Map<string, Bucket>();

  constructor(
    private readonly reflector: Reflector,
    private readonly config: ConfigService,
  ) {}

  canActivate(context: ExecutionContext): boolean {
    const options = this.reflector.getAllAndOverride<RateLimitOptions | undefined>(RATE_LIMIT_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!options || !this.isEnabled()) {
      return true;
    }

    const http = context.switchToHttp();
    const req = http.getRequest<RequestLike>();
    const res = http.getResponse<ResponseLike>();
    const now = Date.now();
    const clientIp = this.resolveClientIp(req);
    const key = `${clientIp}|${req.method}:${req.baseUrl ?? ''}${req.path ?? ''}`;

    let bucket = this.buckets.get(key);
    if (!bucket || bucket.resetAt <= now) {
      this.makeRoom(now);
      bucket = { count: 0, resetAt: now + options.windowMs };
      this.buckets.set(key, bucket);
    }
    bucket.count += 1;

    res.setHeader('X-RateLimit-Limit', options.limit);
    res.setHeader('X-RateLimit-Remaining', Math.max(0, options.limit - bucket.count));

    if (bucket.count > options.limit) {
      res.setHeader('Retry-After', Math.max(1, Math.ceil((bucket.resetAt - now) / 1000)));
      throw new HttpException(
        'Too many requests, please try again later',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
    return true;
  }

  private resolveClientIp(req: RequestLike): string {
    const isRender = (this.config.get<string>('RENDER') ?? process.env.RENDER) === 'true';
    if (isRender) {
      const cfHeader = req.headers?.['cf-connecting-ip'];
      const cfIp = (Array.isArray(cfHeader) ? cfHeader[0] : cfHeader)?.trim();
      if (cfIp) {
        return cfIp;
      }
    }
    return req.ip ?? req.socket?.remoteAddress ?? 'unknown';
  }

  private isEnabled(): boolean {
    const explicit = this.config.get<boolean | undefined>('AUTH_RATE_LIMIT_ENABLED');
    if (explicit !== undefined) {
      return explicit;
    }
    return this.config.get<string>('NODE_ENV') !== 'test';
  }

  private makeRoom(now: number): void {
    if (this.buckets.size < MAX_ENTRIES) {
      return;
    }
    for (const [key, bucket] of this.buckets) {
      if (bucket.resetAt <= now) {
        this.buckets.delete(key);
      }
    }
    if (this.buckets.size >= MAX_ENTRIES) {
      const oldest = this.buckets.keys().next().value;
      if (oldest !== undefined) {
        this.buckets.delete(oldest);
      }
    }
  }
}
