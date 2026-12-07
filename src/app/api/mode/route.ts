import { NextResponse } from "next/server";
import { connection } from "next/server";
import { isDemoMode } from "@/lib/db";

export async function GET() {
  await connection();
  return NextResponse.json({ demo: isDemoMode() });
}
