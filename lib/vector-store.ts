type PineconeMatch = {
  id: string;
  score: number;
  metadata?: Record<string, unknown>;
};

type PineconeQueryResponse = {
  matches?: PineconeMatch[];
};

const pineconeApiKey = process.env.PINECONE_API_KEY ?? "";
const pineconeIndexHost = process.env.PINECONE_INDEX_HOST ?? "";
const pineconeNamespace = process.env.PINECONE_NAMESPACE ?? "pdeu";

function assertPineconeConfig() {
  if (!pineconeApiKey || !pineconeIndexHost) {
    throw new Error("Missing Pinecone config. Set PINECONE_API_KEY and PINECONE_INDEX_HOST.");
  }
}

async function pineconePost<T>(path: string, payload: unknown): Promise<T> {
  assertPineconeConfig();

  const response = await fetch(`https://${pineconeIndexHost}${path}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Api-Key": pineconeApiKey,
      "X-Pinecone-Api-Version": "2025-10"
    },
    body: JSON.stringify(payload)
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Pinecone API error (${response.status}): ${text}`);
  }

  return (await response.json()) as T;
}

export async function upsertVectors(records: Array<{ id: string; values: number[]; metadata: Record<string, unknown> }>) {
  if (!records.length) return;
  await pineconePost("/vectors/upsert", {
    namespace: pineconeNamespace,
    vectors: records
  });
}

export async function queryVectors(vector: number[], topK = 6): Promise<PineconeMatch[]> {
  const response = await pineconePost<PineconeQueryResponse>("/query", {
    namespace: pineconeNamespace,
    vector,
    topK,
    includeMetadata: true
  });

  return response.matches ?? [];
}

export async function deleteBySource(source: string) {
  await pineconePost("/vectors/delete", {
    namespace: pineconeNamespace,
    filter: {
      source: { "$eq": source }
    }
  });
}

export function pineconeConfig() {
  return { pineconeNamespace };
}
