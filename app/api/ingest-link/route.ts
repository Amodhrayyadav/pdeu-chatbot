import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { splitText, storeChunks } from "@/lib/rag";

function isAdminRequest(request: NextRequest): boolean {
  const expected = process.env.ADMIN_UPLOAD_KEY;
  if (!expected) return true;
  const provided = request.headers.get("x-admin-key") ?? "";
  return provided === expected;
}

const payloadSchema = z.object({
  urls: z.array(z.string().url()).min(1).max(10)
});

function stripHtml(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\s+/g, " ")
    .trim();
}

async function fetchTextFromUrl(url: string): Promise<string> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);

  try {
    const response = await fetch(url, {
      method: "GET",
      signal: controller.signal,
      headers: {
        "User-Agent": "PDEU-Campus-Assistant/1.0"
      }
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const contentType = response.headers.get("content-type")?.toLowerCase() ?? "";
    const raw = await response.text();

    if (contentType.includes("text/html")) {
      return stripHtml(raw);
    }

    return raw.replace(/\s+/g, " ").trim();
  } finally {
    clearTimeout(timeout);
  }
}

export async function POST(request: NextRequest) {
  try {
    if (!isAdminRequest(request)) {
      return NextResponse.json({ error: "Unauthorized admin request." }, { status: 401 });
    }

    const body = await request.json();
    const parsed = payloadSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Provide valid website URLs." }, { status: 400 });
    }

    let indexed = 0;
    let skipped = 0;
    let totalChunks = 0;

    for (const url of parsed.data.urls) {
      try {
        const text = await fetchTextFromUrl(url);
        const chunks = splitText(text);

        if (!chunks.length) {
          skipped += 1;
          continue;
        }

        await storeChunks(url, chunks);
        indexed += 1;
        totalChunks += chunks.length;
      } catch {
        skipped += 1;
      }
    }

    if (!indexed) {
      return NextResponse.json({ error: "No website content could be indexed." }, { status: 400 });
    }

    return NextResponse.json({ message: "Website links indexed.", links: indexed, chunks: totalChunks, skipped });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Website ingestion failed.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
