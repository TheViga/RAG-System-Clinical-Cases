import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { User } from '../users/user.entity';
import { DocumentChunk } from './document-chunk.entity';

export type DocumentType =
  | 'lab_result'
  | 'clinical_history'
  | 'imaging_report'
  | 'pathology'
  | 'prescription'
  | 'other';

export type ProcessingStatus = 'pending' | 'processing' | 'completed' | 'failed';

@Entity({ name: 'documents' })
export class Document {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Index()
  @Column({ type: 'uuid' })
  userId!: string;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  user?: User;

  @Column({ type: 'varchar' })
  title!: string;

  @Column({ type: 'varchar' })
  originalFilename!: string;

  @Column({ type: 'varchar' })
  storagePath!: string;

  @Column({ type: 'int' })
  fileSize!: number;

  @Column({ type: 'int', default: 0 })
  pageCount!: number;

  @Column({
    type: 'enum',
    enum: ['lab_result', 'clinical_history', 'imaging_report', 'pathology', 'prescription', 'other'],
    default: 'other',
  })
  documentType!: DocumentType;

  @Column({
    type: 'enum',
    enum: ['pending', 'processing', 'completed', 'failed'],
    default: 'pending',
  })
  processingStatus!: ProcessingStatus;

  @Column({ type: 'text', nullable: true })
  processingError!: string | null;

  @Column({ type: 'jsonb', default: {} })
  metadata!: Record<string, unknown>;

  @OneToMany(() => DocumentChunk, (c) => c.document)
  chunks?: DocumentChunk[];

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;
}
