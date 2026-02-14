import { NextResponse } from "next/server";
import { NextRequest } from "next/server";
import { clearAllChunks } from "@/lib/store";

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

    const removed = await clearAllChunks();
    return NextResponse.json({ message: "Knowledge cleared.", removed });
  } catch {
    return NextResponse.json({ error: "Failed to clear knowledge." }, { status: 500 });
  }
}
