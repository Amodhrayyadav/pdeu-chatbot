# PDEU Campus Assistant (Cloudflare AI + Cloudflare D1)

This setup gives you:
- Public chatbot at `/`
- Admin console at `/admin`
- Cloudflare AI for chat + embeddings
- Cloudflare D1 for knowledge, learning memory, and analytics

## Run locally

1. Create env file:
```bash
cp .env.example .env.local
```

2. Fill `.env.local`:
```env
CLOUDFLARE_CHAT_MODEL=@cf/meta/llama-3.1-8b-instruct
CLOUDFLARE_EMBED_MODEL=@cf/baai/bge-base-en-v1.5
CLOUDFLARE_ACCOUNT_ID=your-account-id
CLOUDFLARE_API_TOKEN=your-cloudflare-api-token
CLOUDFLARE_D1_DATABASE_ID=your-d1-database-id
ADMIN_UPLOAD_KEY=your-strong-secret-key
CONTEXT_MIN_SCORE=0.12
```

3. Start app:
```bash
npm install
npm run dev
```

4. Open:
- Public: [http://localhost:3000](http://localhost:3000)
- Admin: [http://localhost:3000/admin](http://localhost:3000/admin)

## Optional server deployment

```bash
cp .env.deploy.example .env
docker compose up -d --build
```

## Notes

- If context is weak, bot replies: `sorry i dont have ans of it now`
- Bot learns from chat interactions over time.
- Queries are logged for analytics in D1.

## Main files

- `lib/ollama.ts` (Cloudflare AI client)
- `lib/d1.ts` (Cloudflare D1 client)
- `lib/rag.ts`
- `app/api/ingest/route.ts`
- `app/api/ingest-link/route.ts`
