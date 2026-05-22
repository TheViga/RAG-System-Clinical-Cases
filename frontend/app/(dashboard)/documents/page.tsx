'use client';

import { useCallback } from 'react';
import { useDropzone } from 'react-dropzone';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';

import {
  ClinicalDocument,
  listDocuments,
  uploadDocument,
  deleteDocument,
} from '@/lib/api/documents';

export default function DocumentsPage() {
  const qc = useQueryClient();

  const { data, isLoading, isError } = useQuery({
    queryKey: ['documents'],
    queryFn: listDocuments,
    refetchInterval: (q) => {
      const items = (q.state.data as { items?: ClinicalDocument[] } | undefined)?.items ?? [];
      const pending = items.some(
        (d) => d.processingStatus === 'pending' || d.processingStatus === 'processing',
      );
      return pending ? 3000 : false;
    },
  });

  const upload = useMutation({
    mutationFn: (file: File) => uploadDocument(file),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['documents'] }),
  });

  const remove = useMutation({
    mutationFn: (id: string) => deleteDocument(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['documents'] }),
  });

  const onDrop = useCallback(
    (files: File[]) => {
      for (const f of files) upload.mutate(f);
    },
    [upload],
  );

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { 'application/pdf': ['.pdf'] },
    maxSize: 10 * 1024 * 1024,
    multiple: true,
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Your documents</h1>
      </div>

      <div
        {...getRootProps()}
        className={`border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition ${
          isDragActive ? 'border-brand-600 bg-brand-50' : 'border-gray-300 hover:bg-gray-100'
        }`}
      >
        <input {...getInputProps()} />
        <p className="text-gray-700">
          {isDragActive ? 'Drop the PDFs here…' : 'Drag & drop clinical PDFs here, or click to select'}
        </p>
        <p className="text-xs text-gray-500 mt-1">Max 10MB per file. PDF only.</p>
      </div>

      {isLoading && <p className="text-gray-600">Loading documents…</p>}
      {isError && (
        <p className="text-gray-600">
          Could not reach the backend. Make sure the API is running on{' '}
          <code>{process.env.NEXT_PUBLIC_API_URL}</code>.
        </p>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {data?.items.map((d) => (
          <DocumentCard key={d.id} doc={d} onDelete={() => remove.mutate(d.id)} />
        ))}
        {data && data.items.length === 0 && (
          <p className="text-gray-500 col-span-full">No documents yet — upload one above.</p>
        )}
      </div>
    </div>
  );
}

function DocumentCard({ doc, onDelete }: { doc: ClinicalDocument; onDelete: () => void }) {
  const statusStyles: Record<ClinicalDocument['processingStatus'], string> = {
    pending: 'bg-gray-100 text-gray-700',
    processing: 'bg-blue-100 text-blue-700',
    completed: 'bg-green-100 text-green-700',
    failed: 'bg-red-100 text-red-700',
  };
  return (
    <div className="bg-white border border-gray-200 rounded-xl p-4 space-y-2">
      <div className="flex justify-between gap-2">
        <h3 className="font-medium truncate" title={doc.title}>
          {doc.title}
        </h3>
        <span className={`text-xs px-2 py-0.5 rounded-full ${statusStyles[doc.processingStatus]}`}>
          {doc.processingStatus}
        </span>
      </div>
      <p className="text-xs text-gray-500 truncate">{doc.originalFilename}</p>
      <p className="text-xs text-gray-500">
        {doc.documentType.replace(/_/g, ' ')} · {doc.pageCount || '—'} pages
      </p>
      <div className="flex gap-2 pt-2">
        <Link
          href={`/chat/${doc.id}`}
          className={`text-sm px-3 py-1 rounded-md text-white ${
            doc.processingStatus === 'completed'
              ? 'bg-brand-600 hover:bg-brand-700'
              : 'bg-gray-400 pointer-events-none'
          }`}
        >
          Open chat
        </Link>
        <button
          onClick={onDelete}
          className="text-sm px-3 py-1 rounded-md border border-gray-300 hover:bg-gray-100"
        >
          Delete
        </button>
      </div>
    </div>
  );
}
