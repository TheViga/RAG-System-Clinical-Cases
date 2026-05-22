import { apiClient } from './client';

export interface ClinicalDocument {
  id: string;
  title: string;
  originalFilename: string;
  documentType: string;
  processingStatus: 'pending' | 'processing' | 'completed' | 'failed';
  processingError: string | null;
  pageCount: number;
  createdAt: string;
}

export async function listDocuments(): Promise<{
  items: ClinicalDocument[];
  total: number;
}> {
  const { data } = await apiClient.get('/documents');
  return data;
}

export async function uploadDocument(file: File): Promise<ClinicalDocument> {
  const form = new FormData();
  form.append('file', file);
  const { data } = await apiClient.post<ClinicalDocument>('/documents/upload', form, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return data;
}

export async function getDocument(id: string): Promise<ClinicalDocument> {
  const { data } = await apiClient.get<ClinicalDocument>(`/documents/${id}`);
  return data;
}

export async function deleteDocument(id: string): Promise<void> {
  await apiClient.delete(`/documents/${id}`);
}
