import { chatWithContext, embedText } from "@/lib/ollama";
import { appendChunks, createChunkId, listChunks, StoredChunk } from "@/lib/store";

export function splitText(input: string, chunkSize = 900, overlap = 120): string[] {
  const clean = input.replace(/\s+/g, " ").trim();
  if (!clean) return [];

  const chunks: string[] = [];
  let start = 0;

  while (start < clean.length) {
    const end = Math.min(start + chunkSize, clean.length);
    chunks.push(clean.slice(start, end));
    start += chunkSize - overlap;
  }

  return chunks;
}

function cosineSimilarity(a: number[], b: number[]): number {
  const length = Math.min(a.length, b.length);
  if (length === 0) return 0;

  let dot = 0;
  let magA = 0;
  let magB = 0;

  for (let i = 0; i < length; i += 1) {
    dot += a[i] * b[i];
    magA += a[i] * a[i];
    magB += b[i] * b[i];
  }

  if (magA === 0 || magB === 0) return 0;
  return dot / (Math.sqrt(magA) * Math.sqrt(magB));
}

export async function storeChunks(source: string, chunks: string[]): Promise<void> {
  const records: StoredChunk[] = [];

  for (const content of chunks) {
    const embedding = await embedText(content);
    records.push({
      id: createChunkId(),
      source,
      content,
      embedding,
      createdAt: new Date().toISOString()
    });
  }

  await appendChunks(records);
}

export async function retrieveContext(query: string, topK = 5): Promise<string> {
  const [queryEmbedding, records] = await Promise.all([embedText(query), listChunks()]);

  const ranked = records
    .map((record) => ({
      record,
      score: cosineSimilarity(queryEmbedding, record.embedding)
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, topK);

  return ranked
    .map(({ record }, index) => `Source ${index + 1} (${record.source}): ${record.content}`)
    .join("\n\n");
}

export async function retrieveContextWithSources(
  query: string,
  topK = 5
): Promise<{ context: string; sources: string[] }> {
  const [queryEmbedding, records] = await Promise.all([embedText(query), listChunks()]);

  const ranked = records
    .map((record) => ({
      record,
      score: cosineSimilarity(queryEmbedding, record.embedding)
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, topK);

  const context = ranked
    .map(({ record }, index) => `Source ${index + 1} (${record.source}): ${record.content}`)
    .join("\n\n");

  const seen = new Set<string>();
  const sources: string[] = [];
  for (const item of ranked) {
    if (!seen.has(item.record.source)) {
      seen.add(item.record.source);
      sources.push(item.record.source);
    }
  }

  return { context, sources };
}

export async function generateAnswer(question: string, context: string): Promise<string> {
  return chatWithContext(question, context);
}
