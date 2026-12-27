import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { FastifyAdapter, NestFastifyApplication } from '@nestjs/platform-fastify';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { Logger } from 'nestjs-pino';
import helmet from '@fastify/helmet';
import cors from '@fastify/cors';
import cookie from '@fastify/cookie';
import multipart from '@fastify/multipart';
import { writeFileSync, mkdirSync } from 'node:fs';
import { AppModule } from './app.module';
import { loadEnv, corsOrigins } from './config/env';
import { registerBodyParsers } from './common/http';

export async function createApp(): Promise<NestFastifyApplication> {
  const env = loadEnv();
  const app = await NestFactory.create<NestFastifyApplication>(
    AppModule,
    new FastifyAdapter({ trustProxy: true, bodyLimit: 6 * 1024 * 1024 }),
    { bufferLogs: true },
  );
  app.useLogger(app.get(Logger));
  registerBodyParsers(app);
  app.setGlobalPrefix('api/v1', { exclude: ['health', 'ready'] });
  await app.register(helmet as never, { contentSecurityPolicy: false });
  await app.register(cors as never, {
    origin: corsOrigins(env),
    credentials: true,
    methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['content-type', 'authorization', 'idempotency-key', 'x-guest-token', 'x-request-id'],
  });
  await app.register(cookie as never);
  await app.register(multipart as never, { limits: { fileSize: 5 * 1024 * 1024, files: 1 } });
  app.enableShutdownHooks();

  const swaggerConfig = new DocumentBuilder()
    .setTitle('Almas Akhavan API — الماس اخوان')
    .setDescription(
      'Storefront + customer account, site admin panel, and in-person/wholesale (POS) panel. ' +
      'Money is integer Toman. Dates are ISO-8601 UTC. Response envelope: { success, data, message, meta }.',
    )
    .setVersion('1.0')
    .addBearerAuth()
    .addCookieAuth('access_token')
    .build();
  const document = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup('docs', app, document);
  if (process.env.EXPORT_OPENAPI === '1') {
    mkdirSync('docs', { recursive: true });
    writeFileSync('docs/openapi.json', JSON.stringify(document, null, 2));
  }
  return app;
}

async function bootstrap(): Promise<void> {
  const env = loadEnv();
  const app = await createApp();
  await app.listen(env.PORT, env.HOST);
  app.get(Logger).log(`Almas Akhavan API listening on http://${env.HOST}:${env.PORT} (docs: /docs, health: /health)`);
}

if (require.main === module) {
  bootstrap().catch((e: Error) => {
    console.error(e.message);
    process.exit(1);
  });
}
