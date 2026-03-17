import { chatWithContext, embedText } from "@/lib/ollama";
import {
  appendChunks,
  appendLearningEntry,
  createChunkId,
  listLearningEntries,
  StoredChunk
} from "@/lib/store";
import { queryVectors, upsertVectors } from "@/lib/vector-store";

const NO_ANSWER_FALLBACK = "sorry i dont have ans of it now";
const MIN_CONTEXT_SCORE = Number(process.env.CONTEXT_MIN_SCORE ?? 0.12);
const STOPWORDS = new Set([
  "the",
  "a",
  "an",
  "and",
  "or",
  "is",
  "are",
  "to",
  "of",
  "for",
  "in",
  "on",
  "at",
  "with",
  "from",
  "by",
  "be",
  "as",
  "it",
  "this",
  "that",
  "i",
  "me",
  "my",
  "you",
  "your",
  "we",
  "our"
]);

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

function normalizeText(input: string): string {
  return input.toLowerCase().replace(/[^a-z0-9\s]/g, " ").replace(/\s+/g, " ").trim();
}

function tokenize(input: string): string[] {
  return normalizeText(input)
    .split(" ")
    .map((token) => token.trim())
    .filter((token) => token.length > 1 && !STOPWORDS.has(token));
}

function lexicalOverlapScore(query: string, content: string): number {
  const qTokens = new Set(tokenize(query));
  if (!qTokens.size) return 0;
  const cTokens = new Set(tokenize(content));
  let matched = 0;
  for (const token of qTokens) {
    if (cTokens.has(token)) matched += 1;
  }
  return matched / qTokens.size;
}

function blendedScore(query: string, embeddingScore: number, content: string): number {
  const lexical = lexicalOverlapScore(query, content);
  const tokenCount = tokenize(query).length;

  // Short/half questions depend more on lexical anchors.
  if (tokenCount <= 3) {
    return embeddingScore * 0.55 + lexical * 0.45;
  }

  return embeddingScore * 0.75 + lexical * 0.25;
}

export async function storeChunks(source: string, chunks: string[]): Promise<void> {
  const records: StoredChunk[] = [];
  const pineconeRecords: Array<{ id: string; values: number[]; metadata: Record<string, unknown> }> = [];

  for (const content of chunks) {
    const embedding = await embedText(content);
    const id = createChunkId();
    records.push({
      id,
      source,
      content,
      embedding,
      createdAt: new Date().toISOString()
    });
    pineconeRecords.push({
      id,
      values: embedding,
      metadata: { source, content }
    });
  }

  await appendChunks(records);
  await upsertVectors(pineconeRecords);
}

export async function retrieveContext(query: string, topK = 5): Promise<string> {
  const queryEmbedding = await embedText(query);
  const matches = await queryVectors(queryEmbedding, topK);
  return matches
    .map((match, index) => {
      const source = String(match.metadata?.source ?? "unknown");
      const content = String(match.metadata?.content ?? "");
      return `Source ${index + 1} (${source}): ${content}`;
    })
    .join("\n\n");
}

export async function retrieveContextWithSources(
  query: string,
  topK = 5
): Promise<{ context: string; sources: string[]; hasConfidentContext: boolean; queryEmbedding: number[] }> {
  const [queryEmbedding, learnedEntries] = await Promise.all([
    embedText(query),
    listLearningEntries(250)
  ]);

  const pineconeMatches = await queryVectors(queryEmbedding, topK);
  const rankedKnowledge = pineconeMatches
    .map((match) => {
      const source = String(match.metadata?.source ?? "unknown");
      const content = String(match.metadata?.content ?? "");
      const baseScore = match.score ?? 0;
      return {
        source,
        content,
        score: blendedScore(query, baseScore, content)
      };
    })
    .sort((a, b) => b.score - a.score);

  const rankedLearning = learnedEntries
    .map((entry) => ({
      entry,
      score: blendedScore(query, cosineSimilarity(queryEmbedding, entry.embedding), entry.question)
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 2);

  const ranked = rankedKnowledge.slice(0, topK);
  const bestScore = ranked[0]?.score ?? 0;
  const queryTokenCount = tokenize(query).length;
  const dynamicThreshold = queryTokenCount <= 3 ? Math.max(0.08, MIN_CONTEXT_SCORE - 0.03) : MIN_CONTEXT_SCORE;
  const hasConfidentContext = bestScore >= dynamicThreshold;

  if (!hasConfidentContext) {
    return { context: "", sources: [], hasConfidentContext: false, queryEmbedding };
  }

  const context = ranked
    .map((item, index) => `Source ${index + 1} (${item.source}): ${item.content}`)
    .join("\n\n");

  const learnedContext = rankedLearning
    .filter((item) => item.score >= MIN_CONTEXT_SCORE)
    .map(
      (item, index) =>
        `Learned Example ${index + 1}: Q: ${item.entry.question}\nA: ${item.entry.answer}`
    )
    .join("\n\n");

  const finalContext = learnedContext ? `${context}\n\n${learnedContext}` : context;

  const seen = new Set<string>();
  const sources: string[] = [];
  for (const item of ranked) {
    if (!seen.has(item.source)) {
      seen.add(item.source);
      sources.push(item.source);
    }
  }

  if (learnedContext) {
    sources.push("chat-learning");
  }

  return { context: finalContext, sources, hasConfidentContext: true, queryEmbedding };
}

export async function generateAnswer(
  question: string,
  context: string,
  history: Array<{ role: "user" | "assistant"; content: string }> = []
): Promise<string> {
  if (!context.trim()) {
    return NO_ANSWER_FALLBACK;
  }
  return chatWithContext(question, context, history);
}

export async function learnFromChat(
  question: string,
  answer: string,
  queryEmbedding?: number[]
): Promise<void> {
  if (!question.trim() || !answer.trim()) return;
  if (answer.trim().toLowerCase() === NO_ANSWER_FALLBACK) return;

  const embedding = queryEmbedding ?? (await embedText(question));
  await appendLearningEntry({
    id: createChunkId(),
    question,
    answer,
    embedding,
    createdAt: new Date().toISOString()
  });
}
