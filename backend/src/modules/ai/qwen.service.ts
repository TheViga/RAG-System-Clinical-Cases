import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios, { AxiosInstance } from 'axios';

/**
 * Qwen access via Ollama's native HTTP API.
 *
 * Endpoints used:
 *   - POST /api/embeddings  →  single-text embedding vector
 *   - POST /api/chat        →  chat-completion style generation
 *
 * Both calls are wrapped with try/catch and surface friendly errors so callers
 * never see raw Axios stack traces in API responses.
 */
@Injectable()
export class QwenService {
  private readonly logger = new Logger(QwenService.name);
  private readonly http: AxiosInstance;
  private readonly genModel: string;
  private readonly embedModel: string;
  private readonly embedDim: number;

  constructor(config: ConfigService) {
    const baseUrl = config.get<string>('qwen.baseUrl', 'http://localhost:11434');
    this.genModel = config.get<string>('qwen.genModel', 'qwen3:8b');
    this.embedModel = config.get<string>('qwen.embedModel', 'qwen3-embedding:0.6b');
    this.embedDim = config.get<number>('qwen.embedDim', 1024);
    this.http = axios.create({ baseURL: baseUrl, timeout: 120_000 });
  }

  getEmbedDim(): number {
    return this.embedDim;
  }

  /** Generate an embedding for a single string. Returns a number[] of length embedDim. */
  async embed(text: string): Promise<number[]> {
    try {
      const { data } = await this.http.post<{ embedding: number[] }>('/api/embeddings', {
        model: this.embedModel,
        prompt: text,
      });
      if (!Array.isArray(data.embedding)) {
        throw new Error('Ollama did not return an embedding array');
      }
      return data.embedding;
    } catch (err) {
      this.logger.error(`embed() failed: ${(err as Error).message}`);
      throw new Error('Failed to generate embedding via Ollama');
    }
  }

  /**
   * Embed N texts with a small batch concurrency and a delay between batches.
   * Ollama serves one request at a time per model, so we keep batchSize small.
   */
  async embedBatch(texts: string[], batchSize = 10, delayMs = 500): Promise<number[][]> {
    const out: number[][] = [];
    for (let i = 0; i < texts.length; i += batchSize) {
      const batch = texts.slice(i, i + batchSize);
      const vectors = await Promise.all(batch.map((t) => this.embed(t)));
      out.push(...vectors);
      if (i + batchSize < texts.length) {
        await new Promise((resolve) => setTimeout(resolve, delayMs));
      }
    }
    return out;
  }

  /**
   * Chat-style generation that returns the raw assistant text.
   *
   * `format: 'json'` asks Ollama to constrain output to valid JSON for models
   * that support it — Qwen 3 honors this. Callers should still defensively
   * parse and tolerate failures.
   */
  async generate(opts: {
    system: string;
    user: string;
    json?: boolean;
    temperature?: number;
  }): Promise<string> {
    try {
      const { data } = await this.http.post<{ message: { content: string } }>('/api/chat', {
        model: this.genModel,
        stream: false,
        format: opts.json ? 'json' : undefined,
        options: { temperature: opts.temperature ?? 0.2 },
        messages: [
          { role: 'system', content: opts.system },
          { role: 'user', content: opts.user },
        ],
      });
      return data.message?.content ?? '';
    } catch (err) {
      this.logger.error(`generate() failed: ${(err as Error).message}`);
      throw new Error('Failed to generate completion via Ollama');
    }
  }
}
