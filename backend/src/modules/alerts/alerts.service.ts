import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { DocumentAlert } from './document-alert.entity';
import { QwenService } from '../ai/qwen.service';
import { ALERT_DETECTION_PROMPT, AlertItem } from '../ai/prompts';

@Injectable()
export class AlertsService {
  private readonly logger = new Logger(AlertsService.name);

  constructor(
    @InjectRepository(DocumentAlert) private readonly alerts: Repository<DocumentAlert>,
    private readonly qwen: QwenService,
  ) {}

  /**
   * Ask Qwen to analyze the full document text and return clinical alerts.
   * Failures are logged but do not throw — alert detection is best-effort.
   */
  async detectAndStore(documentId: string, fullText: string): Promise<DocumentAlert[]> {
    // Cap input to keep latency and context bounded.
    const trimmed = fullText.length > 12_000 ? fullText.slice(0, 12_000) : fullText;
    const raw = await this.qwen.generate({
      system: ALERT_DETECTION_PROMPT,
      user: trimmed,
      json: true,
      temperature: 0.1,
    });

    let parsed: AlertItem[] = [];
    try {
      const json = JSON.parse(raw);
      if (Array.isArray(json)) {
        parsed = json as AlertItem[];
      } else if (Array.isArray((json as { alerts?: AlertItem[] }).alerts)) {
        parsed = (json as { alerts: AlertItem[] }).alerts;
      }
    } catch (err) {
      this.logger.warn(`Could not parse alerts JSON for doc ${documentId}: ${(err as Error).message}`);
      return [];
    }

    if (parsed.length === 0) return [];

    const entities = parsed
      .filter((a) => a && typeof a.finding === 'string')
      .map((a) =>
        this.alerts.create({
          documentId,
          type: (['critical', 'warning', 'info'] as const).includes(a.type) ? a.type : 'info',
          category: a.category ?? 'other',
          finding: a.finding,
          value: a.value ?? '',
          referenceRange: a.referenceRange ?? null,
          recommendation: a.recommendation ?? null,
        }),
      );
    return this.alerts.save(entities);
  }

  listForDocument(documentId: string): Promise<DocumentAlert[]> {
    return this.alerts.find({ where: { documentId }, order: { createdAt: 'DESC' } });
  }
}
