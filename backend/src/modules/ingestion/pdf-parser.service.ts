import { Injectable, Logger } from '@nestjs/common';
import pdfParse from 'pdf-parse';
import type { PageText } from './chunking.service';

/**
 * Extract page-keyed text from a PDF buffer. Uses pdf-parse for native text;
 * for scanned PDFs where extraction yields too few characters per page, callers
 * can fall back to OCR (Tesseract.js) — wired in IngestionService.
 */
@Injectable()
export class PdfParserService {
  private readonly logger = new Logger(PdfParserService.name);
  private readonly minCharsPerPage = 100;

  async extractPages(pdfBuffer: Buffer): Promise<{ pages: PageText[]; needsOcr: boolean }> {
    const pages: PageText[] = [];

    const result = await pdfParse(pdfBuffer, {
      // pdf-parse's pagerender receives a PDF.js page; we accumulate per-page text.
      pagerender: async (pageData: {
        getTextContent: () => Promise<{ items: Array<{ str: string }> }>;
      }) => {
        const tc = await pageData.getTextContent();
        const text = tc.items.map((i) => i.str).join(' ');
        pages.push({ pageNumber: pages.length + 1, text });
        return text;
      },
    });

    const numPages = result.numpages ?? pages.length;
    while (pages.length < numPages) {
      pages.push({ pageNumber: pages.length + 1, text: '' });
    }

    const avgChars =
      pages.reduce((acc, p) => acc + p.text.length, 0) / Math.max(1, pages.length);
    const needsOcr = avgChars < this.minCharsPerPage;
    if (needsOcr) {
      this.logger.warn(
        `PDF appears to be scanned (avg ${Math.round(avgChars)} chars/page). OCR fallback recommended.`,
      );
    }
    return { pages, needsOcr };
  }
}
