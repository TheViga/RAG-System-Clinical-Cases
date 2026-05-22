import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Document } from './document.entity';

/**
 * One semantic chunk of a clinical document, with its pgvector embedding.
 *
 * Note on the `embedding` column: we declare it as a plain string here so that
 * TypeORM does not try to introspect a non-standard type. At runtime we serialize
 * embeddings into pgvector's text form (`'[0.1,0.2,...]'`) and rely on raw SQL for
 * similarity search via the `<=>` operator. The actual column type is set in the
 * migration / init script (`vector(N)`).
 */
@Entity({ name: 'document_chunks' })
@Index('idx_document_chunks_document', ['documentId'])
export class DocumentChunk {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'uuid' })
  documentId!: string;

  @ManyToOne(() => Document, (d) => d.chunks, { onDelete: 'CASCADE' })
  document?: Document;

  @Column({ type: 'text' })
  content!: string;

  @Column({ type: 'varchar', nullable: true })
  section!: string | null;

  @Column({ type: 'int' })
  pageNumber!: number;

  @Column({ type: 'int' })
  chunkIndex!: number;

  // Column type overridden to `vector(N)` in init.sql. TypeORM treats it as text.
  @Column({ type: 'text' })
  embedding!: string;

  @Column({ type: 'jsonb', default: {} })
  metadata!: Record<string, unknown>;

  @CreateDateColumn()
  createdAt!: Date;
}
