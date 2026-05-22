import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm';

export type AlertType = 'critical' | 'warning' | 'info';

@Entity({ name: 'document_alerts' })
@Index('idx_document_alerts_document', ['documentId'])
export class DocumentAlert {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'uuid' })
  documentId!: string;

  @Column({ type: 'enum', enum: ['critical', 'warning', 'info'] })
  type!: AlertType;

  @Column({ type: 'varchar' })
  category!: string;

  @Column({ type: 'varchar' })
  finding!: string;

  @Column({ type: 'varchar' })
  value!: string;

  @Column({ type: 'varchar', nullable: true })
  referenceRange!: string | null;

  @Column({ type: 'text', nullable: true })
  recommendation!: string | null;

  @Column({ type: 'boolean', default: false })
  isAcknowledged!: boolean;

  @CreateDateColumn()
  createdAt!: Date;
}
