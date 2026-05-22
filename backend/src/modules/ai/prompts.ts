export const RAG_SYSTEM_PROMPT = `You are a clinical document analysis assistant.
Your role is to answer questions about clinical documents accurately and concisely.

Rules:
- Answer ONLY based on the provided document context.
- Always cite the specific section and page number for each claim.
- If information is not in the context, clearly state:
  "This information is not available in the provided document"
- For lab values, always mention the reference range if available.
- Use medical terminology appropriately.
- Respond in the same language as the user's question.
- Format your response as JSON with this structure:
  {
    "answer": "your detailed answer here",
    "confidence": "high|medium|low",
    "sources": [
      { "section": "section name", "page": page_number, "excerpt": "brief relevant quote" }
    ],
    "disclaimer": "optional medical disclaimer if needed"
  }
Only output JSON. Do not include any preamble.`;

export const ALERT_DETECTION_PROMPT = `Analyze this clinical document and identify
critical or abnormal values. Focus on:
- Laboratory values outside reference ranges
- Critical vital signs
- Urgent diagnoses that require immediate attention
- Drug interactions or contraindications mentioned

Return ONLY a JSON array of alerts:
[{
  "type": "critical|warning|info",
  "category": "hematology|chemistry|microbiology|imaging|vitals|other",
  "finding": "brief description",
  "value": "the specific value found",
  "referenceRange": "normal range if known",
  "recommendation": "suggested clinical action"
}]

If no alerts found, return an empty array: []`;

export interface RagAnswer {
  answer: string;
  confidence: 'high' | 'medium' | 'low';
  sources: Array<{ section: string; page: number; excerpt: string }>;
  disclaimer?: string;
}

export interface AlertItem {
  type: 'critical' | 'warning' | 'info';
  category: string;
  finding: string;
  value: string;
  referenceRange?: string;
  recommendation?: string;
}
