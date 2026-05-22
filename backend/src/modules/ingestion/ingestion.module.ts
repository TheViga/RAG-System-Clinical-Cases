import { Module, forwardRef } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BullModule } from '@nestjs/bull';
import { Document } from '../documents/document.entity';
import { DocumentChunk } from '../documents/document-chunk.entity';
import { IngestionService } from './ingestion.service';
import { IngestionProcessor } from './ingestion.processor';
import { ChunkingService } from './chunking.service';
import { PdfParserService } from './pdf-parser.service';
import { AiModule } from '../ai/ai.module';
import { AlertsModule } from '../alerts/alerts.module';
import { DocumentsModule } from '../documents/documents.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([Document, DocumentChunk]),
    BullModule.registerQueue({ name: 'ingestion' }),
    AiModule,
    forwardRef(() => DocumentsModule),
    AlertsModule,
  ],
  providers: [IngestionService, IngestionProcessor, ChunkingService, PdfParserService],
  exports: [IngestionService],
})
export class IngestionModule {}
