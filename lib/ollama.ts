const accountId = process.env.CLOUDFLARE_ACCOUNT_ID ?? "";
const apiToken = process.env.CLOUDFLARE_API_TOKEN ?? "";
const baseUrl = `https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/v1`;

function assertConfig() {
  if (!accountId || !apiToken) {
    throw new Error("Missing Cloudflare AI config. Set CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN.");
  }
}

async function cloudflarePost<T>(path: string, payload: unknown): Promise<T> {
  assertConfig();

  const response = await fetch(`${baseUrl}${path}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiToken}`
    },
    body: JSON.stringify(payload)
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Cloudflare AI error (${response.status}): ${text}`);
  }

  return (await response.json()) as T;
}

export async function embedText(text: string): Promise<number[]> {
  const model = process.env.CLOUDFLARE_EMBED_MODEL ?? "@cf/baai/bge-base-en-v1.5";
  const response = await cloudflarePost<{
    data?: Array<{ embedding?: number[] }>;
    result?: { data?: Array<{ embedding?: number[] }> };
  }>("/embeddings", {
    model,
    input: [text]
  });

  const embedding = response.data?.[0]?.embedding ?? response.result?.data?.[0]?.embedding;
  if (!embedding?.length) {
    throw new Error("Cloudflare embedding response did not include vectors.");
  }

  return embedding;
}

export async function chatWithContext(
  question: string,
  context: string,
  history: Array<{ role: "user" | "assistant"; content: string }> = []
): Promise<string> {
  const model = process.env.CLOUDFLARE_CHAT_MODEL ?? "@cf/meta/llama-3.1-8b-instruct";
  const limitedHistory = history.slice(-8);
  const response = await cloudflarePost<{
    choices?: Array<{ message?: { content?: string } }>;
    result?: { response?: string };
  }>("/chat/completions", {
    model,
    temperature: 0.2,
    messages: [
      {
        role: "system",
        content:
          "You are the PDEU campus assistant. Generate clear, helpful answers strictly from provided context. If user question is partial/incomplete, infer likely intent from context and answer what is available. If context is insufficient, say exactly: sorry i dont have ans of it now. Do not fabricate facts."
      },
      ...limitedHistory.map((item) => ({ role: item.role, content: item.content })),
      {
        role: "user",
        content: `Question: ${question}\n\nPDEU context:\n${context || "No context found."}\n\nRespond with:\n1) Direct answer from available data\n2) Key details or steps\n3) If missing info, use exact fallback sentence`
      }
    ]
  });

  const content = response.choices?.[0]?.message?.content ?? response.result?.response;
  if (!content) {
    throw new Error("Cloudflare chat response did not include text.");
  }

  return content;
}
