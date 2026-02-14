import { NextRequest, NextResponse } from "next/server";
import { splitText, storeChunks } from "@/lib/rag";

function isAdminRequest(request: NextRequest): boolean {
  const expected = process.env.ADMIN_UPLOAD_KEY;
  if (!expected) return true;
  const provided = request.headers.get("x-admin-key") ?? "";
  return provided === expected;
}

export async function POST(request: NextRequest) {
  try {
    if (!isAdminRequest(request)) {
      return NextResponse.json({ error: "Unauthorized admin request." }, { status: 401 });
    }

    const formData = await request.formData();
    const files = formData.getAll("files").filter((item): item is File => item instanceof File);
    const single = formData.get("file");
    if (single instanceof File) files.push(single);

    if (!files.length) {
      return NextResponse.json({ error: "Please upload at least one PDF file." }, { status: 400 });
    }

    const pdfParse = (await import("pdf-parse/lib/pdf-parse.js")).default;
    let totalChunks = 0;
    let indexedFiles = 0;

    for (const file of files) {
      if (file.type && file.type !== "application/pdf") continue;
      const bytes = Buffer.from(await file.arrayBuffer());
      const parsed = await pdfParse(bytes);
      const chunks = splitText(parsed.text);
      if (!chunks.length) continue;
      await storeChunks(file.name, chunks);
      totalChunks += chunks.length;
      indexedFiles += 1;
    }

    if (!indexedFiles) {
      return NextResponse.json({ error: "No readable PDF content found." }, { status: 400 });
    }

    return NextResponse.json({
      message: "PDF files indexed successfully.",
      files: indexedFiles,
      chunks: totalChunks
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Ingestion failed.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
