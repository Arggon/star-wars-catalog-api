import { INestApplication, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { PostgresExceptionFilter } from './shared/http/postgres-exception.filter';

export function configureApp(app: INestApplication): void {
  const config = app.get(ConfigService, { strict: false });
  const isProduction = config.get<string>('NODE_ENV') === 'production';
  const corsOrigins = (config.get<string>('CORS_ORIGINS') ?? '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  const trustProxyHops =
    config.get<number>('TRUST_PROXY_HOPS') ?? (process.env.RENDER === 'true' ? 3 : 1);

  const httpAdapter = app.getHttpAdapter();
  if (httpAdapter.getType() === 'express') {
    const expressApp = httpAdapter.getInstance();
    expressApp.disable('x-powered-by');
    expressApp.set('trust proxy', trustProxyHops);
  }

  app.use(
    (_req: unknown, res: { setHeader(name: string, value: string): void }, next: () => void) => {
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('X-Frame-Options', 'DENY');
      res.setHeader('Referrer-Policy', 'no-referrer');
      res.setHeader('Permissions-Policy', 'geolocation=(), microphone=(), camera=()');
      if (isProduction) {
        res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
      }
      next();
    },
  );

  app.enableCors(corsOrigins.length > 0 ? { origin: corsOrigins } : undefined);
  app.useGlobalFilters(new PostgresExceptionFilter());
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  const swaggerConfig = new DocumentBuilder()
    .setTitle('Star Wars Movies & Series API')
    .setDescription(
      'Backend API for managing Star Wars movies and series with Vertical Slices, CQRS/Mediator, JWT RBAC, PostgreSQL, and swapi.tech v2 synchronization.',
    )
    .setVersion('1.0.0')
    .addBearerAuth(
      {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        description: 'Paste the JWT accessToken returned by POST /auth/login or POST /auth/signup',
      },
      'jwt',
    )
    .build();

  const document = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup('docs', app, document, {
    swaggerOptions: {
      persistAuthorization: true,
    },
  });
}
