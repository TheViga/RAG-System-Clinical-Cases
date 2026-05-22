import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { QwenService } from '../ai/qwen.service';

/**
 * Ensures the `document_chunks.embedding` column is the correct `vector(N)`
 * type and that an IVFFlat index exists. TypeORM's synchronize creates the
 * column as `text` (per our entity), so we promote it here on startup.
 *
 * All statements are idempotent and guarded by information_schema lookups so
 * they only run when needed.
 */
@Injectable()
export class VectorBootstrapService implements OnApplicationBootstrap {
  private readonly logger = new Logger(VectorBootstrapService.name);

  constructor(
    @InjectDataSource() private readonly ds: DataSource,
    private readonly qwen: QwenService,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    const dim = this.qwen.getEmbedDim();

    await this.ds.query(`CREATE EXTENSION IF NOT EXISTS vector`);

    const [col] = await this.ds.query(
      `SELECT data_type, udt_name FROM information_schema.columns
        WHERE table_name = 'document_chunks' AND column_name = 'embedding'`,
    );
    if (!col) {
      this.logger.warn('document_chunks.embedding column not found yet — skipping vector bootstrap');
      return;
    }

    if (col.udt_name !== 'vector') {
      this.logger.log(`Promoting embedding column to vector(${dim})`);
      // Empty out any rows first — they would not be parseable as vectors anyway.
      await this.ds.query(`DELETE FROM document_chunks`);
      await this.ds.query(
        `ALTER TABLE document_chunks ALTER COLUMN embedding TYPE vector(${dim}) USING NULL::vector`,
      );
    }

    await this.ds.query(
      `CREATE INDEX IF NOT EXISTS idx_document_chunks_embedding
         ON document_chunks USING ivfflat (embedding vector_cosine_ops)
         WITH (lists = 100)`,
    );
  }
}
