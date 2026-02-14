# PDEU Campus Assistant (Cloudflare AI + D1 + Admin Bulk Upload)

This app provides:
- Public chat at `/` (no login)
- Admin document management at `/admin`
- Bulk PDF upload (multiple PDFs at once)
- Cloudflare Workers AI backend
- Cloudflare D1 persistent storage for uploaded knowledge
- Source citations in answers

## 1) Create Cloudflare D1 database

In Cloudflare Dashboard:
1. Go to **Storage & Databases** -> **D1 SQL Database**
2. Create a database (example: `pdeu-knowledge`)
3. Copy the **Database ID**

## 2) Configure environment

Create env file:

```bash
cp .env.example .env.local
```

Set values in `.env.local`:

```env
CLOUDFLARE_ACCOUNT_ID=your-account-id
CLOUDFLARE_API_TOKEN=your-api-token
CLOUDFLARE_CHAT_MODEL=@cf/meta/llama-3.1-8b-instruct
CLOUDFLARE_EMBED_MODEL=@cf/baai/bge-base-en-v1.5
CLOUDFLARE_D1_DATABASE_ID=your-d1-database-id
ADMIN_UPLOAD_KEY=your-strong-secret-key
```

## 3) Local development

```bash
npm install
npm run dev
```

Open:
- Public chat: [http://localhost:3000](http://localhost:3000)
- Admin: [http://localhost:3000/admin](http://localhost:3000/admin)

D1 tables are auto-created when first API request runs.

## 4) Deploy (no need to keep terminal running)

### Docker server deployment

1. Prepare deployment env:
```bash
cp .env.deploy.example .env
```
Fill all values in `.env`.

2. Build and run:
```bash
docker compose up -d --build
```

3. Open:
- Public chat: `http://SERVER_IP:3000`
- Admin: `http://SERVER_IP:3000/admin`

Now it runs on server continuously, not on your laptop terminal.

## 5) Production notes

- Keep `ADMIN_UPLOAD_KEY` private.
- Put Nginx/Caddy in front and use HTTPS.
- Restrict `/admin` by IP if possible.

## Main files

- `app/page.tsx` - public chat page
- `app/admin/page.tsx` - admin bulk-upload page
- `app/api/chat/route.ts` - public chat endpoint
- `app/api/ingest/route.ts` - admin upload endpoint
- `app/api/knowledge/reset/route.ts` - admin reset endpoint
- `lib/ollama.ts` - Cloudflare AI client functions
- `lib/d1.ts` - Cloudflare D1 API client
- `lib/store.ts` - D1-backed storage
- `lib/rag.ts` - chunk/retrieval pipeline
- `docker-compose.yml` - deployment stack
