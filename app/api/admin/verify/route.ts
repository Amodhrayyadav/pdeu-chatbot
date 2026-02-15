import { NextRequest, NextResponse } from "next/server";

function isAdminRequest(request: NextRequest): boolean {
  const expected = process.env.ADMIN_UPLOAD_KEY;
  if (!expected) return true;
  const provided = request.headers.get("x-admin-key") ?? "";
  return provided === expected;
}

export async function POST(request: NextRequest) {
  if (!isAdminRequest(request)) {
    return NextResponse.json({ ok: false, error: "Invalid admin key." }, { status: 401 });
  }

  return NextResponse.json({ ok: true });
}
