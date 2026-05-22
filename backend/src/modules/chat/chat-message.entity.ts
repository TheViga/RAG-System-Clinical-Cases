import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm';

export type ChatRole = 'user' | 'assistant';

@Entity({ name: 'chat_messages' })
@Index('idx_chat_messages_session', ['sessionId'])
export class ChatMessage {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'uuid' })
  sessionId!: string;

  @Column({ type: 'enum', enum: ['user', 'assistant'] })
  role!: ChatRole;

  @Column({ type: 'text' })
  content!: string;

  @Column({ type: 'jsonb', nullable: true })
  sourcesUsed!: Array<{
    chunkId: string;
    section: string | null;
    page: number;
    excerpt: string;
    similarity: number;
  }> | null;

  @Column({ type: 'int', nullable: true })
  tokensUsed!: number | null;

  @CreateDateColumn()
  createdAt!: Date;
}
