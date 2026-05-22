import { Injectable, Logger } from '@nestjs/common';
import { QwenService } from '../ai/qwen.service';
import { VectorSearchService } from '../embeddings/vector-search.service';
import { RAG_SYSTEM_PROMPT, RagAnswer } from '../ai/prompts';

export interface RagResult {
  answer: RagAnswer;
  rawSources: Array<{
    chunkId: string;
    section: string | null;
    page: number;
    excerpt: string;
    similarity: number;
  }>;
}

/**
 * Retrieval-Augmented Generation orchestrator.
 *
 * 1. Embed the user question.
 * 2. Find top-K similar chunks scoped to the target document.
 * 3. Build a context block citing section + page for each chunk.
 * 4. Ask Qwen to answer strictly from that context, in structured JSON.
 */
@Injectable()
export class RagService {
  private readonly logger = new Logger(RagService.name);

  constructor(
    private readonly qwen: QwenService,
    private readonly search: VectorSearchService,
  ) {}

  async answer(documentId: string, question: string): Promise<RagResult> {
    const queryEmbedding = await this.qwen.embed(question);
    const chunks = await this.search.findRelevantChunks(queryEmbedding, documentId, 5, 0.5);

    if (chunks.length === 0) {
      return {
        answer: {
          answer: 'This information is not available in the provided document.',
          confidence: 'low',
          sources: [],
        },
        rawSources: [],
      };
    }

    const context = chunks
      .map(
        (c, i) =>
          `[Source ${i + 1} | section: ${c.section ?? 'unknown'} | page: ${c.pageNumber}]\n${c.content}`,
      )
      .join('\n\n---\n\n');

    const user = `Document context:\n\n${context}\n\nQuestion: ${question}\n\nAnswer using ONLY the context above. Cite section names and page numbers.`;

    const raw = await this.qwen.generate({
      system: RAG_SYSTEM_PROMPT,
      user,
      json: true,
      temperature: 0.1,
    });

    let parsed: RagAnswer;
    try {
      parsed = JSON.parse(raw) as RagAnswer;
    } catch (err) {
      this.logger.warn(`RAG model returned unparseable JSON: ${(err as Error).message}`);
      parsed = {
        answer: raw,
        confidence: 'low',
        sources: chunks.map((c) => ({
          section: c.section ?? 'unknown',
          page: c.pageNumber,
          excerpt: c.content.slice(0, 160),
        })),
      };
    }

    return {
      answer: parsed,
      rawSources: chunks.map((c) => ({
        chunkId: c.id,
        section: c.section,
        page: c.pageNumber,
        excerpt: c.content.slice(0, 240),
        similarity: c.similarity,
      })),
    };
  }
}
