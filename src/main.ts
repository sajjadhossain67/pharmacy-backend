import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import helmet from 'helmet';
import { AppModule } from './app.module';
import { GlobalExceptionFilter } from './common/filters/global-exception.filter';
import { TransformInterceptor } from './common/interceptors/transform.interceptor';
import { AuthService } from './auth/auth.service';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const configService = app.get(ConfigService);

  // Security: Helmet HTTP headers
  app.use(helmet());

  // CORS: restrict to frontend domain in production
  const nodeEnv = configService.get<string>('NODE_ENV', 'development');
  if (nodeEnv === 'production') {
    app.enableCors({
      origin: configService.get<string>('FRONTEND_URL', 'http://localhost:4200'),
      methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization'],
      credentials: true,
    });
  } else {
    app.enableCors();
  }

  // Global API prefix
  app.setGlobalPrefix('api/v1');

  // Global validation pipe with class-validator
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,         // Strip unknown properties
      forbidNonWhitelisted: false,
      transform: true,         // Auto-transform types (e.g. string -> number)
      transformOptions: {
        enableImplicitConversion: true,
      },
    }),
  );

  // Global exception filter
  app.useGlobalFilters(new GlobalExceptionFilter());

  // Global response transform interceptor
  app.useGlobalInterceptors(new TransformInterceptor());

  // Create default admin user on first boot
  const authService = app.get(AuthService);
  await authService.createDefaultAdmin();

  const port = configService.get<number>('PORT', 3000);
  await app.listen(port);

  console.log(`\n🚀 Pharmacy Backend running on: http://localhost:${port}/api/v1`);
  console.log(`📋 Environment: ${nodeEnv}`);
  console.log(`🔑 Default credentials: admin / admin123\n`);
}

bootstrap();
