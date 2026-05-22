import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
  forwardRef,
} from '@nestjs/common';
import { InjectQueue } from '@nestjs/bull';
import { InjectRepository } from '@nestjs/typeorm';
import { Queue } from 'bull';
import { Repository } from 'typeorm';
import { v4 as uuid } from 'uuid';

import { Document, ProcessingStatus } from './document.entity';
import { StorageService } from './storage.service';
import { ListDocumentsDto } from './dto/list-documents.dto';

const PDF_MAGIC = Buffer.from([0x25, 0x50, 0x44, 0x46]); // '%PDF'

@Injectable()
export class DocumentsService {
  constructor(
    @InjectRepository(Document) private readonly docs: Repository<Document>,
    private readonly storage: StorageService,
    @InjectQueue('ingestion') private readonly queue: Queue,
  ) {}

  /**
   * Validate a PDF upload (mime + magic bytes), persist to MinIO, and enqueue ingestion.
   */
  async upload(
    userId: string,
    file: { buffer: Buffer; originalname: string; mimetype: string; size: number },
  ): Promise<Document> {
    if (file.mimetype !== 'application/pdf') {
      throw new BadRequestException('Only PDF files are accepted');
    }
    if (file.size > 10 * 1024 * 1024) {
      throw new BadRequestException('File too large (max 10MB)');
    }
    if (!file.buffer.subarray(0, 4).equals(PDF_MAGIC)) {
      throw new BadRequestException('File does not appear to be a valid PDF');
    }

    const key = `${userId}/${uuid()}.pdf`;
    await this.storage.put(key, file.buffer);

    const doc = this.docs.create({
      userId,
      title: file.originalname.replace(/\.pdf$/i, ''),
      originalFilename: file.originalname,
      storagePath: key,
      fileSize: file.size,
      pageCount: 0,
      documentType: 'other',
      processingStatus: 'pending',
    });
    const saved = await this.docs.save(doc);

    await this.queue.add('process', { documentId: saved.id }, { removeOnComplete: true });
    return saved;
  }

  async list(
    userId: string,
    dto: ListDocumentsDto,
  ): Promise<{ items: Document[]; total: number; page: number; limit: number }> {
    const page = dto.page ?? 1;
    const limit = dto.limit ?? 20;
    const qb = this.docs
      .createQueryBuilder('d')
      .where('d.userId = :userId', { userId })
      .orderBy('d.createdAt', 'DESC')
      .skip((page - 1) * limit)
      .take(limit);
    if (dto.status) {
      qb.andWhere('d.processingStatus = :status', { status: dto.status });
    }
    const [items, total] = await qb.getManyAndCount();
    return { items, total, page, limit };
  }

  async getOwned(id: string, userId: string): Promise<Document> {
    const doc = await this.docs.findOne({ where: { id } });
    if (!doc) throw new NotFoundException('Document not found');
    if (doc.userId !== userId) throw new ForbiddenException();
    return doc;
  }

  async updateStatus(
    id: string,
    status: ProcessingStatus,
    patch: Partial<Pick<Document, 'processingError' | 'pageCount' | 'documentType' | 'metadata'>> = {},
  ): Promise<void> {
    await this.docs.update({ id }, { processingStatus: status, ...patch } as any);
  }

  async remove(id: string, userId: string): Promise<void> {
    const doc = await this.getOwned(id, userId);
    await this.storage.remove(doc.storagePath).catch(() => undefined);
    await this.docs.delete({ id: doc.id });
  }
}
