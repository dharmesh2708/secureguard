import { NextResponse } from "next/server";
import { listAuditEntries } from "@/lib/audit/store";

export const runtime = "nodejs";

export async function GET() {
  const entries = await listAuditEntries(50);
  return NextResponse.json({ entries }, { status: 200 });
}
