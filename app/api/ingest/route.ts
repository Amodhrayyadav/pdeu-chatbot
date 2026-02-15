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
      return NextResponse.json({ error: "Please upload at least one document file." }, { status: 400 });
    }

    const pdfParse = (await import("pdf-parse/lib/pdf-parse.js")).default;
    let totalChunks = 0;
    let indexedFiles = 0;
    let skippedFiles = 0;

    const textLikeExtensions = new Set([
      "txt",
      "md",
      "csv",
      "json",
      "html",
      "htm",
      "xml",
      "log",
      "rtf"
    ]);

    const getExtension = (name: string): string => {
      const parts = name.toLowerCase().split(".");
      return parts.length > 1 ? parts[parts.length - 1] : "";
    };

    const extractBinaryReadableText = (buffer: Buffer): string => {
      // Best-effort extraction for binary office files when no dedicated parser is used.
      const raw = buffer.toString("utf8");
      const matches = raw.match(/[A-Za-z0-9][A-Za-z0-9 ,./:@()\-_\n\r]{3,}/g) ?? [];
      return matches.join(" ").replace(/\s+/g, " ").trim();
    };

    const parseFileToText = async (file: File): Promise<string> => {
      const extension = getExtension(file.name);
      const bytes = Buffer.from(await file.arrayBuffer());

      if (file.type === "application/pdf" || extension === "pdf") {
        const parsed = await pdfParse(bytes);
        return parsed.text ?? "";
      }

      if (textLikeExtensions.has(extension) || file.type.startsWith("text/")) {
        return bytes.toString("utf8");
      }

      // For doc/docx/ppt/pptx/xls/xlsx and other formats, keep best-effort extraction.
      return extractBinaryReadableText(bytes);
    };

    for (const file of files) {
      const text = await parseFileToText(file);
      const chunks = splitText(text);
      if (!chunks.length) {
        skippedFiles += 1;
        continue;
      }
      await storeChunks(file.name, chunks);
      totalChunks += chunks.length;
      indexedFiles += 1;
    }

    if (!indexedFiles) {
      return NextResponse.json({ error: "No readable content found in uploaded files." }, { status: 400 });
    }

    return NextResponse.json({
      message: "Documents indexed successfully.",
      files: indexedFiles,
      chunks: totalChunks,
      skipped: skippedFiles
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Ingestion failed.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
