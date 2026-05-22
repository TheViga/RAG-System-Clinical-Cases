import { Injectable } from '@nestjs/common';

const CLINICAL_SECTIONS_ES = [
  'motivo de consulta',
  'enfermedad actual',
  'antecedentes personales',
  'antecedentes familiares',
  'antecedentes',
  'revision por sistemas',
  'examen físico',
  'examen fisico',
  'signos vitales',
  'paraclínicos',
  'paraclinicos',
  'laboratorios',
  'resultados',
  'impresión diagnóstica',
  'impresion diagnostica',
  'diagnóstico',
  'diagnostico',
  'plan',
  'tratamiento',
  'medicamentos',
  'evolución',
  'evolucion',
];

const CLINICAL_SECTIONS_EN = [
  'chief complaint',
  'history of present illness',
  'past medical history',
  'family history',
  'review of systems',
  'physical examination',
  'vital signs',
  'laboratory results',
  'imaging',
  'assessment',
  'diagnosis',
  'plan',
  'treatment',
  'medications',
  'follow up',
];

const ALL_SECTIONS = [...CLINICAL_SECTIONS_ES, ...CLINICAL_SECTIONS_EN];

/** Rough token estimator (1 token ≈ 4 chars). Sufficient for chunk sizing. */
export function estimateTokens(text: string): number {
  return Math.ceil(text.length / 4);
}

export interface PageText {
  pageNumber: number;
  text: string;
}

export interface RawChunk {
  content: string;
  section: string | null;
  pageNumber: number;
  chunkIndex: number;
  tokenCount: number;
}

@Injectable()
export class ChunkingService {
  private readonly minTokens = 50;
  private readonly maxTokens = 1000;
  private readonly fallbackChunkTokens = 800;
  private readonly fallbackOverlapTokens = 100;

  /**
   * Split text from multiple PDF pages into clinical-aware chunks.
   *
   * Strategy:
   * 1. For each page, detect clinical section headers (case-insensitive regex).
   * 2. If sections are found, slice the page text at those boundaries.
   * 3. If no sections are detected anywhere, fall back to 800-token sliding
   *    windows with 100-token overlap, on the joined text.
   * 4. Merge chunks under `minTokens` into the previous chunk; split chunks
   *    over `maxTokens` at sentence boundaries.
   */
  chunk(pages: PageText[]): RawChunk[] {
    const sectionPattern = new RegExp(
      `(?:^|\\n)\\s*(${ALL_SECTIONS.map(escapeRegex).join('|')})\\s*[:\\-]?\\s*\\n`,
      'gi',
    );

    const sectionAware: RawChunk[] = [];
    for (const page of pages) {
      const matches = Array.from(page.text.matchAll(sectionPattern));
      if (matches.length === 0) continue;

      let cursor = 0;
      let currentSection: string | null = null;
      for (const m of matches) {
        const idx = m.index ?? 0;
        if (idx > cursor) {
          const content = page.text.slice(cursor, idx).trim();
          if (content) {
            sectionAware.push({
              content,
              section: currentSection,
              pageNumber: page.pageNumber,
              chunkIndex: 0,
              tokenCount: estimateTokens(content),
            });
          }
        }
        currentSection = m[1].toLowerCase();
        cursor = idx + m[0].length;
      }
      const tail = page.text.slice(cursor).trim();
      if (tail) {
        sectionAware.push({
          content: tail,
          section: currentSection,
          pageNumber: page.pageNumber,
          chunkIndex: 0,
          tokenCount: estimateTokens(tail),
        });
      }
    }

    const raw = sectionAware.length > 0 ? sectionAware : this.fallbackChunks(pages);
    const normalized = this.normalizeSizes(raw);
    return normalized.map((c, i) => ({ ...c, chunkIndex: i }));
  }

  private fallbackChunks(pages: PageText[]): RawChunk[] {
    const out: RawChunk[] = [];
    for (const page of pages) {
      const text = page.text.trim();
      if (!text) continue;
      const targetChars = this.fallbackChunkTokens * 4;
      const overlapChars = this.fallbackOverlapTokens * 4;
      let i = 0;
      while (i < text.length) {
        const slice = text.slice(i, i + targetChars);
        out.push({
          content: slice,
          section: null,
          pageNumber: page.pageNumber,
          chunkIndex: 0,
          tokenCount: estimateTokens(slice),
        });
        if (i + targetChars >= text.length) break;
        i += targetChars - overlapChars;
      }
    }
    return out;
  }

  private normalizeSizes(chunks: RawChunk[]): RawChunk[] {
    const merged: RawChunk[] = [];
    for (const c of chunks) {
      if (merged.length > 0 && c.tokenCount < this.minTokens) {
        const prev = merged[merged.length - 1];
        prev.content = `${prev.content}\n${c.content}`;
        prev.tokenCount = estimateTokens(prev.content);
        continue;
      }
      merged.push({ ...c });
    }

    const out: RawChunk[] = [];
    for (const c of merged) {
      if (c.tokenCount <= this.maxTokens) {
        out.push(c);
        continue;
      }
      const sentences = c.content.split(/(?<=[.!?])\s+/);
      let buf = '';
      for (const s of sentences) {
        if (estimateTokens(buf + ' ' + s) > this.maxTokens && buf) {
          out.push({ ...c, content: buf.trim(), tokenCount: estimateTokens(buf) });
          buf = s;
        } else {
          buf = buf ? `${buf} ${s}` : s;
        }
      }
      if (buf.trim()) {
        out.push({ ...c, content: buf.trim(), tokenCount: estimateTokens(buf) });
      }
    }
    return out;
  }
}

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
