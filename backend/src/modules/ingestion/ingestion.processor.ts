import { Process, Processor } from '@nestjs/bull';
import { Logger } from '@nestjs/common';
import { Job } from 'bull';
import { IngestionService } from './ingestion.service';

@Processor('ingestion')
export class IngestionProcessor {
  private readonly logger = new Logger(IngestionProcessor.name);

  constructor(private readonly ingestion: IngestionService) {}

  @Process('process')
  async handle(job: Job<{ documentId: string }>): Promise<void> {
    this.logger.log(`Processing job ${job.id} for document ${job.data.documentId}`);
    await this.ingestion.processDocument(job.data.documentId);
  }
}
