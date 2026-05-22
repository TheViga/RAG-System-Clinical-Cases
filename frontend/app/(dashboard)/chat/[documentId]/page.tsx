'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { useMutation, useQuery } from '@tanstack/react-query';
import ReactMarkdown from 'react-markdown';
import { getDocument } from '@/lib/api/documents';
import {
  ChatMessage,
  createSession,
  listMessages,
  sendMessage,
} from '@/lib/api/chat';

export default function ChatPage() {
  const params = useParams<{ documentId: string }>();
  const documentId = params.documentId;

  const docQuery = useQuery({
    queryKey: ['document', documentId],
    queryFn: () => getDocument(documentId),
  });

  const [sessionId, setSessionId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');

  useEffect(() => {
    let cancelled = false;
    createSession(documentId).then((s) => {
      if (!cancelled) {
        setSessionId(s.id);
        listMessages(s.id).then((m) => {
          if (!cancelled) setMessages(m);
        });
      }
    });
    return () => {
      cancelled = true;
    };
  }, [documentId]);

  const send = useMutation({
    mutationFn: async (content: string) => {
      if (!sessionId) throw new Error('Session not ready');
      return sendMessage(sessionId, content);
    },
    onSuccess: (res) => {
      setMessages((prev) => [...prev, res.user, res.assistant]);
      setInput('');
    },
  });

  return (
    <div className="grid grid-cols-1 md:grid-cols-5 gap-6 h-[calc(100vh-8rem)]">
      <aside className="md:col-span-3 bg-white border border-gray-200 rounded-xl p-4 overflow-y-auto">
        <h2 className="font-medium mb-2">{docQuery.data?.title ?? 'Document'}</h2>
        <p className="text-sm text-gray-500 mb-4">
          PDF preview goes here (PDF.js integration is wired in client code; see README).
        </p>
        <div className="aspect-[3/4] bg-gray-100 rounded-md flex items-center justify-center text-gray-400">
          PDF preview placeholder
        </div>
      </aside>

      <section className="md:col-span-2 bg-white border border-gray-200 rounded-xl flex flex-col">
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {messages.length === 0 && (
            <p className="text-sm text-gray-500">
              Ask a question about this document. Answers will cite section and page.
            </p>
          )}
          {messages.map((m) => (
            <MessageBubble key={m.id} message={m} />
          ))}
          {send.isPending && (
            <p className="text-sm text-gray-500 italic">Thinking…</p>
          )}
        </div>
        <form
          className="border-t border-gray-200 p-3 flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (input.trim()) send.mutate(input.trim());
          }}
        >
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask a question…"
            className="flex-1 border border-gray-300 rounded-md px-3 py-2 text-sm"
          />
          <button
            type="submit"
            disabled={send.isPending || !sessionId}
            className="px-4 py-2 rounded-md bg-brand-600 text-white hover:bg-brand-700 disabled:opacity-60 text-sm"
          >
            Send
          </button>
        </form>
      </section>
    </div>
  );
}

function MessageBubble({ message }: { message: ChatMessage }) {
  const isUser = message.role === 'user';
  return (
    <div className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}>
      <div
        className={`max-w-[85%] rounded-xl px-3 py-2 text-sm ${
          isUser ? 'bg-brand-600 text-white' : 'bg-gray-100 text-gray-900'
        }`}
      >
        <div className="prose prose-sm max-w-none">
          <ReactMarkdown>{message.content}</ReactMarkdown>
        </div>
        {message.sourcesUsed && message.sourcesUsed.length > 0 && (
          <details className="mt-2 text-xs">
            <summary className="cursor-pointer opacity-80">
              Sources ({message.sourcesUsed.length})
            </summary>
            <ul className="mt-1 space-y-1">
              {message.sourcesUsed.map((s) => (
                <li key={s.chunkId} className="opacity-90">
                  <strong>{s.section ?? 'unknown'}</strong> · p.{s.page} ·{' '}
                  {(s.similarity * 100).toFixed(0)}%
                  <div className="italic opacity-80">{s.excerpt}</div>
                </li>
              ))}
            </ul>
          </details>
        )}
      </div>
    </div>
  );
}
