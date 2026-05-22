import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ChatSession } from './chat-session.entity';
import { ChatMessage } from './chat-message.entity';
import { RagService } from './rag.service';
import { UsersService } from '../users/users.service';
import { DocumentsService } from '../documents/documents.service';

@Injectable()
export class ChatService {
  constructor(
    @InjectRepository(ChatSession) private readonly sessions: Repository<ChatSession>,
    @InjectRepository(ChatMessage) private readonly messages: Repository<ChatMessage>,
    private readonly rag: RagService,
    private readonly users: UsersService,
    private readonly docs: DocumentsService,
  ) {}

  async createSession(userId: string, documentId: string, title?: string): Promise<ChatSession> {
    // Ownership check.
    await this.docs.getOwned(documentId, userId);
    return this.sessions.save(
      this.sessions.create({ userId, documentId, title: title ?? null }),
    );
  }

  listSessions(userId: string): Promise<ChatSession[]> {
    return this.sessions.find({
      where: { userId },
      order: { updatedAt: 'DESC' },
    });
  }

  async getOwnedSession(id: string, userId: string): Promise<ChatSession> {
    const s = await this.sessions.findOne({ where: { id } });
    if (!s) throw new NotFoundException('Session not found');
    if (s.userId !== userId) throw new ForbiddenException();
    return s;
  }

  async listMessages(sessionId: string, userId: string): Promise<ChatMessage[]> {
    await this.getOwnedSession(sessionId, userId);
    return this.messages.find({
      where: { sessionId },
      order: { createdAt: 'ASC' },
    });
  }

  async sendMessage(
    sessionId: string,
    userId: string,
    content: string,
  ): Promise<{ user: ChatMessage; assistant: ChatMessage }> {
    const session = await this.getOwnedSession(sessionId, userId);

    if (!(await this.users.canQuery(userId))) {
      throw new ForbiddenException(
        'Demo limit reached. Clone the repo to run locally.',
      );
    }

    const userMsg = await this.messages.save(
      this.messages.create({ sessionId, role: 'user', content }),
    );

    const { answer, rawSources } = await this.rag.answer(session.documentId, content);

    const assistantMsg = await this.messages.save(
      this.messages.create({
        sessionId,
        role: 'assistant',
        content: answer.answer,
        sourcesUsed: rawSources,
        tokensUsed: null,
      }),
    );

    await this.users.incrementQueryCount(userId);
    await this.sessions.update({ id: session.id }, { updatedAt: new Date() });

    return { user: userMsg, assistant: assistantMsg };
  }
}
