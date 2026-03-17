import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { deleteBySource as deleteFromStore } from "@/lib/store";
import { deleteBySource as deleteFromPinecone } from "@/lib/vector-store";

function isAdminRequest(request: NextRequest): boolean {
  const expected = process.env.ADMIN_UPLOAD_KEY;
  if (!expected) return true;
  const provided = request.headers.get("x-admin-key") ?? "";
  return provided === expected;
}

const payloadSchema = z.object({
  source: z.string().min(1).max(400)
});

export async function POST(request: NextRequest) {
  if (!isAdminRequest(request)) {
    return NextResponse.json({ error: "Unauthorized admin request." }, { status: 401 });
  }

  const body = await request.json();
  const parsed = payloadSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid source." }, { status: 400 });
  }

  await deleteFromStore(parsed.data.source);
  await deleteFromPinecone(parsed.data.source);

  return NextResponse.json({ ok: true });
}
