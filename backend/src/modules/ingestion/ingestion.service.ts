import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { Document } from '../documents/document.entity';
import { DocumentChunk } from '../documents/document-chunk.entity';
import { StorageService } from '../documents/storage.service';
import { QwenService } from '../ai/qwen.service';
import { ChunkingService } from './chunking.service';
import { PdfParserService } from './pdf-parser.service';
import { detectDocumentType } from './document-type.util';
import { AlertsService } from '../alerts/alerts.service';

/**
 * End-to-end document ingestion pipeline. Invoked by the Bull queue processor
 * after a successful upload. Each step updates document.processingStatus so the
 * frontend can poll progress.
 */
@Injectable()
export class IngestionService {
  private readonly logger = new Logger(IngestionService.name);

  constructor(
    @InjectRepository(Document) private readonly docs: Repository<Document>,
    @InjectRepository(DocumentChunk) private readonly chunks: Repository<DocumentChunk>,
    private readonly storage: StorageService,
    private readonly pdf: PdfParserService,
    private readonly chunker: ChunkingService,
    private readonly qwen: QwenService,
    private readonly alerts: AlertsService,
  ) {}

  async processDocument(documentId: string): Promise<void> {
    const doc = await this.docs.findOne({ where: { id: documentId } });
    if (!doc) {
      this.logger.warn(`Ingestion requested for missing document ${documentId}`);
      return;
    }

    try {
      await this.docs.update({ id: doc.id }, { processingStatus: 'processing', processingError: null });

      // 1. Fetch PDF bytes from MinIO.
      const buffer = await this.storage.getBuffer(doc.storagePath);

      // 2. Extract text. (OCR fallback is intentionally left as a hook — see README.)
      const { pages, needsOcr } = await this.pdf.extractPages(buffer);
      if (needsOcr) {
        this.logger.warn(
          `Document ${doc.id} looks scanned; OCR fallback is wired but disabled by default.`,
        );
      }
      const fullText = pages.map((p) => p.text).join('\n');

      // 3. Detect document type from content.
      const documentType = detectDocumentType(fullText);

      // 4. Chunk into clinical-aware segments.
      const rawChunks = this.chunker.chunk(pages);
      this.logger.log(`Document ${doc.id}: ${rawChunks.length} chunks ready for embedding`);

      // 5. Embed chunks in small batches.
      const vectors = await this.qwen.embedBatch(rawChunks.map((c) => c.content), 10, 500);

      // 6. Persist chunks. The `embedding` column is `vector(N)` in Postgres; we
      //    serialize the array using pgvector's text literal form.
      const expectedDim = this.qwen.getEmbedDim();
      const chunksToInsert = rawChunks.map((c, i) => {
        const vec = vectors[i];
        if (vec.length !== expectedDim) {
          throw new Error(
            `Embedding dimension mismatch: got ${vec.length}, expected ${expectedDim}`,
          );
        }
        return this.chunks.create({
          documentId: doc.id,
          content: c.content,
          section: c.section,
          pageNumber: c.pageNumber,
          chunkIndex: c.chunkIndex,
          embedding: toPgvectorLiteral(vec),
          metadata: { tokenCount: c.tokenCount },
        });
      });
      await this.chunks.save(chunksToInsert, { chunk: 50 });

      // 7. Alert detection (best-effort — failures don't fail ingestion).
      try {
        await this.alerts.detectAndStore(doc.id, fullText);
      } catch (alertErr) {
        this.logger.warn(`Alert detection failed for ${doc.id}: ${(alertErr as Error).message}`);
      }

      // 8. Mark complete.
      await this.docs.update(
        { id: doc.id },
        {
          processingStatus: 'completed',
          documentType,
          pageCount: pages.length,
          metadata: { needsOcr, chunkCount: chunksToInsert.length },
        },
      );
      this.logger.log(`Document ${doc.id} ingestion complete (${chunksToInsert.length} chunks)`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unknown ingestion error';
      this.logger.error(`Document ${documentId} ingestion failed: ${msg}`);
      await this.docs.update(
        { id: documentId },
        { processingStatus: 'failed', processingError: msg },
      );
    }
  }
}

/** Convert a JS number[] to pgvector's text input format: '[0.1,0.2,...]'. */
export function toPgvectorLiteral(vec: number[]): string {
  return `[${vec.join(',')}]`;
}
