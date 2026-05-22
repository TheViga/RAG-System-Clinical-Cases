import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { DocumentChunk } from '../documents/document-chunk.entity';
import { toPgvectorLiteral } from '../ingestion/ingestion.service';

export interface RetrievedChunk {
  id: string;
  content: string;
  section: string | null;
  pageNumber: number;
  chunkIndex: number;
  similarity: number;
}

@Injectable()
export class VectorSearchService {
  constructor(
    @InjectRepository(DocumentChunk) private readonly chunks: Repository<DocumentChunk>,
  ) {}

  /**
   * Cosine-similarity search via pgvector's `<=>` operator. Returns up to topK
   * chunks scoped to a single document, filtered by similarityThreshold.
   *
   * pgvector distance: `embedding <=> query` returns 1 - cosine_similarity.
   * We expose `1 - distance` as `similarity` for human-friendly thresholds.
   */
  async findRelevantChunks(
    queryEmbedding: number[],
    documentId: string,
    topK = 5,
    similarityThreshold = 0.7,
  ): Promise<RetrievedChunk[]> {
    const literal = toPgvectorLiteral(queryEmbedding);
    const rows = await this.chunks.query(
      `SELECT id, content, section, "pageNumber", "chunkIndex",
              1 - (embedding <=> $1::vector) AS similarity
         FROM document_chunks
        WHERE "documentId" = $2
          AND 1 - (embedding <=> $1::vector) > $3
        ORDER BY embedding <=> $1::vector
        LIMIT $4`,
      [literal, documentId, similarityThreshold, topK],
    );
    return rows.map((r: Record<string, unknown>) => ({
      id: String(r.id),
      content: String(r.content),
      section: r.section ? String(r.section) : null,
      pageNumber: Number(r.pageNumber),
      chunkIndex: Number(r.chunkIndex),
      similarity: Number(r.similarity),
    }));
  }
}
