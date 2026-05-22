import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BullModule } from '@nestjs/bull';
import { ThrottlerModule } from '@nestjs/throttler';

import configuration from './config/configuration';
import { validationSchema } from './config/validation';

import { AuthModule } from './modules/auth/auth.module';
import { UsersModule } from './modules/users/users.module';
import { DocumentsModule } from './modules/documents/documents.module';
import { IngestionModule } from './modules/ingestion/ingestion.module';
import { EmbeddingsModule } from './modules/embeddings/embeddings.module';
import { ChatModule } from './modules/chat/chat.module';
import { AlertsModule } from './modules/alerts/alerts.module';
import { AiModule } from './modules/ai/ai.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      load: [configuration],
      validationSchema,
      validationOptions: { allowUnknown: true, abortEarly: false },
    }),

    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (cs: ConfigService) => ({
        type: 'postgres',
        host: cs.get<string>('db.host'),
        port: cs.get<number>('db.port'),
        username: cs.get<string>('db.user'),
        password: cs.get<string>('db.password'),
        database: cs.get<string>('db.name'),
        autoLoadEntities: true,
        synchronize: cs.get<string>('app.nodeEnv') !== 'production',
        logging: false,
      }),
    }),

    BullModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (cs: ConfigService) => ({
        redis: {
          host: cs.get<string>('redis.host'),
          port: cs.get<number>('redis.port'),
        },
      }),
    }),

    ThrottlerModule.forRoot([
      { name: 'default', ttl: 60_000, limit: 60 },
      { name: 'auth', ttl: 60_000, limit: 5 },
      { name: 'chat', ttl: 60_000, limit: 10 },
    ]),

    AuthModule,
    UsersModule,
    DocumentsModule,
    IngestionModule,
    EmbeddingsModule,
    ChatModule,
    AlertsModule,
    AiModule,
  ],
})
export class AppModule {}
