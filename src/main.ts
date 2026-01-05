import { NestFactory } from '@nestjs/core';
import { Logger, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import { Request, Response } from 'express';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const configService = app.get(ConfigService);

  app.setGlobalPrefix('api');

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: true,
    }),
  );

  app.enableCors();

  const config = new DocumentBuilder()
    .setTitle('NestJS Boilerplate API')
    .setDescription(
      'A comprehensive NestJS boilerplate with authentication, database, and email support',
    )
    .setVersion('1.0')
    .addBearerAuth()
    .addTag('Auth', 'Authentication endpoints')
    .addTag('Users', 'User management endpoints')
    .build();

  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('api/docs', app, document);

  // Expose swagger.json for API client generation in development
  if (process.env.NODE_ENV !== 'production') {
    app.use('/api-json', (_req: Request, res: Response) => {
      res.json(document);
    });
  }

  const port = configService.get<number>('app.port', 3001);

  await app.listen(port);
  const logger = new Logger('Bootstrap');

  logger.log(`Application is running on: ${await app.getUrl()}`);
  logger.log(`Swagger documentation available at: ${await app.getUrl()}/api/docs`);

  if (process.env.NODE_ENV !== 'production') {
    logger.log(`Swagger JSON available at: ${await app.getUrl()}/api-json`);
  }
}

bootstrap();
