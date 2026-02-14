import { d1Query } from "@/lib/d1";

export type StoredChunk = {
  id: string;
  source: string;
  content: string;
  embedding: number[];
  createdAt: string;
};

type D1ChunkRow = {
  id: string;
  source: string;
  content: string;
  embedding: string;
  created_at: string;
};

function safeParseEmbedding(raw: string): number[] {
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(Number) : [];
  } catch {
    return [];
  }
}

export async function listChunks(): Promise<StoredChunk[]> {
  const rows = await d1Query<D1ChunkRow>(
    `SELECT id, source, content, embedding, created_at FROM knowledge_chunks`
  );

  return rows.map((row) => ({
    id: row.id,
    source: row.source,
    content: row.content,
    embedding: safeParseEmbedding(row.embedding),
    createdAt: row.created_at
  }));
}

export async function appendChunks(chunks: StoredChunk[]): Promise<void> {
  for (const chunk of chunks) {
    await d1Query(
      `
      INSERT INTO knowledge_chunks (id, source, content, embedding, created_at)
      VALUES (?1, ?2, ?3, ?4, ?5)
      `,
      [chunk.id, chunk.source, chunk.content, JSON.stringify(chunk.embedding), chunk.createdAt]
    );
  }
}

export async function clearAllChunks(): Promise<number> {
  const countRows = await d1Query<{ count: number | string }>(
    `SELECT COUNT(*) AS count FROM knowledge_chunks`
  );
  const removed = Number(countRows[0]?.count ?? 0);

  await d1Query(`DELETE FROM knowledge_chunks`);
  return removed;
}

export function createChunkId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}
