import { TypeOrmModuleOptions } from '@nestjs/typeorm';
import { ConfigService } from '@nestjs/config';

export const getDatabaseConfig = (
  configService: ConfigService,
): TypeOrmModuleOptions => {
  const isProduction = configService.get<string>('NODE_ENV') === 'production';

  // WARNING: synchronize MUST be false in production.
  // Use migrations only: npm run migration:generate -- -n <Name>
  //                      npm run migration:run
  if (isProduction && configService.get<string>('DB_SYNCHRONIZE') === 'true') {
    throw new Error(
      'DB_SYNCHRONIZE=true is not allowed in production. Use migrations.',
    );
  }

  return {
    type: 'postgres',
    host: configService.get<string>('DB_HOST', 'localhost'),
    port: configService.get<number>('DB_PORT', 5432),
    username: configService.get<string>('DB_USERNAME', 'postgres'),
    password: configService.get<string>('DB_PASSWORD', 'password'),
    database: configService.get<string>('DB_NAME', 'pharmacy_db'),
    entities: [__dirname + '/../**/*.entity{.ts,.js}'],
    migrations: [__dirname + '/../database/migrations/*{.ts,.js}'],
    // Auto-sync schema in development only. Never in production.
    synchronize: !isProduction,
    logging: !isProduction,
    extra: {
      // Connection pool settings for production
      max: isProduction ? 20 : 5,
      min: isProduction ? 2 : 1,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 2000,
    },
  };
};
