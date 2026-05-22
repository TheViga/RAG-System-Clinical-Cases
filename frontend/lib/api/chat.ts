import { apiClient } from './client';

export interface ChatMessage {
  id: string;
  sessionId: string;
  role: 'user' | 'assistant';
  content: string;
  sourcesUsed:
    | Array<{ chunkId: string; section: string | null; page: number; excerpt: string; similarity: number }>
    | null;
  createdAt: string;
}

export interface ChatSession {
  id: string;
  documentId: string;
  title: string | null;
  createdAt: string;
  updatedAt: string;
}

export async function createSession(documentId: string, title?: string): Promise<ChatSession> {
  const { data } = await apiClient.post<ChatSession>('/chat/sessions', { documentId, title });
  return data;
}

export async function listMessages(sessionId: string): Promise<ChatMessage[]> {
  const { data } = await apiClient.get<ChatMessage[]>(`/chat/sessions/${sessionId}/messages`);
  return data;
}

export async function sendMessage(
  sessionId: string,
  content: string,
): Promise<{ user: ChatMessage; assistant: ChatMessage }> {
  const { data } = await apiClient.post(`/chat/sessions/${sessionId}/messages`, { content });
  return data;
}
