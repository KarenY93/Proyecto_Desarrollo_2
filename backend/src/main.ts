import { NestFactory } from '@nestjs/core';
import { AppModule, ObserveInstrument } from './app.module.js';
import { JsonLoggerService } from './ops/json-logger.service.js';

async function bootstrap() {
  const logger = new JsonLoggerService();
  const app = await NestFactory.create(AppModule, {
    instrument: ObserveInstrument,
    logger,
  });
  app.enableCors();
  app.enableShutdownHooks();
  const port = process.env.PORT ?? 3000;
  await app.listen(port);
  logger.log({ event: 'server_started', port }, 'Bootstrap');
}
await bootstrap();
