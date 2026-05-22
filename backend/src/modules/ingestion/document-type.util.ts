import type { DocumentType } from '../documents/document.entity';

interface TypeHeuristic {
  type: DocumentType;
  keywords: string[];
}

const HEURISTICS: TypeHeuristic[] = [
  {
    type: 'lab_result',
    keywords: [
      'hemograma',
      'hematology',
      'cbc',
      'glucose',
      'cholesterol',
      'creatinina',
      'creatinine',
      'electrolitos',
      'electrolytes',
      'urinalysis',
      'reference range',
      'rango de referencia',
    ],
  },
  {
    type: 'imaging_report',
    keywords: ['radiograf', 'tomograf', 'ultrasound', 'ecograf', 'mri', 'ct scan', 'x-ray', 'imaging report'],
  },
  {
    type: 'pathology',
    keywords: ['biopsy', 'biopsia', 'histopatholog', 'histopatolog', 'pathologic diagnosis', 'diagnóstico patológico'],
  },
  {
    type: 'prescription',
    keywords: ['rx ', 'prescription', 'recipe médico', 'receta', 'medications:', 'sig:'],
  },
  {
    type: 'clinical_history',
    keywords: [
      'motivo de consulta',
      'enfermedad actual',
      'history of present illness',
      'chief complaint',
      'antecedentes personales',
    ],
  },
];

export function detectDocumentType(fullText: string): DocumentType {
  const lower = fullText.toLowerCase();
  let best: { type: DocumentType; score: number } = { type: 'other', score: 0 };
  for (const h of HEURISTICS) {
    const score = h.keywords.reduce((acc, kw) => acc + (lower.includes(kw) ? 1 : 0), 0);
    if (score > best.score) best = { type: h.type, score };
  }
  return best.score > 0 ? best.type : 'other';
}
