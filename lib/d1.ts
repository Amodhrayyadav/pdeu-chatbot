const accountId = process.env.CLOUDFLARE_ACCOUNT_ID ?? "";
const apiToken = process.env.CLOUDFLARE_API_TOKEN ?? "";
const databaseId = process.env.CLOUDFLARE_D1_DATABASE_ID ?? "";

let schemaReady = false;

function assertD1Config() {
  if (!accountId || !apiToken || !databaseId) {
    throw new Error(
      "Missing D1 config. Set CLOUDFLARE_ACCOUNT_ID, CLOUDFLARE_API_TOKEN, and CLOUDFLARE_D1_DATABASE_ID."
    );
  }
}

async function d1Request<T>(sql: string, params: unknown[] = []): Promise<T[]> {
  assertD1Config();

  const url = `https://api.cloudflare.com/client/v4/accounts/${accountId}/d1/database/${databaseId}/query`;
  const response = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiToken}`
    },
    body: JSON.stringify({ sql, params })
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Cloudflare D1 error (${response.status}): ${text}`);
  }

  const payload = (await response.json()) as {
    success?: boolean;
    errors?: Array<{ message?: string }>;
    result?: Array<{ success?: boolean; error?: string; results?: T[] }>;
  };

  if (!payload.success) {
    const message = payload.errors?.[0]?.message ?? "Unknown D1 API failure.";
    throw new Error(`Cloudflare D1 API failure: ${message}`);
  }

  const statement = payload.result?.[0];
  if (!statement?.success) {
    throw new Error(`Cloudflare D1 statement failure: ${statement?.error ?? "Unknown SQL error."}`);
  }

  return statement.results ?? [];
}

export async function ensureD1Schema(): Promise<void> {
  if (schemaReady) return;

  await d1Request(
    `
    CREATE TABLE IF NOT EXISTS knowledge_chunks (
      id TEXT PRIMARY KEY,
      source TEXT NOT NULL,
      content TEXT NOT NULL,
      embedding TEXT NOT NULL,
      created_at TEXT NOT NULL
    )
    `
  );

  await d1Request(
    `CREATE INDEX IF NOT EXISTS idx_knowledge_chunks_source ON knowledge_chunks(source)`
  );

  await d1Request(
    `
    CREATE TABLE IF NOT EXISTS chat_learning (
      id TEXT PRIMARY KEY,
      question TEXT NOT NULL,
      answer TEXT NOT NULL,
      embedding TEXT NOT NULL,
      created_at TEXT NOT NULL
    )
    `
  );

  await d1Request(
    `CREATE INDEX IF NOT EXISTS idx_chat_learning_created_at ON chat_learning(created_at)`
  );

  await d1Request(
    `
    CREATE TABLE IF NOT EXISTS query_logs (
      id TEXT PRIMARY KEY,
      question TEXT NOT NULL,
      created_at TEXT NOT NULL
    )
    `
  );

  await d1Request(`CREATE INDEX IF NOT EXISTS idx_query_logs_created_at ON query_logs(created_at)`);

  schemaReady = true;
}

export async function d1Query<T>(sql: string, params: unknown[] = []): Promise<T[]> {
  await ensureD1Schema();
  return d1Request<T>(sql, params);
}
