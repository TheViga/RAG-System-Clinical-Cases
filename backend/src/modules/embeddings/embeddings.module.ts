import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DocumentChunk } from '../documents/document-chunk.entity';
import { VectorSearchService } from './vector-search.service';
import { AiModule } from '../ai/ai.module';
import { VectorBootstrapService } from './vector-bootstrap.service';

@Module({
  imports: [TypeOrmModule.forFeature([DocumentChunk]), AiModule],
  providers: [VectorSearchService, VectorBootstrapService],
  exports: [VectorSearchService],
})
export class EmbeddingsModule {}
