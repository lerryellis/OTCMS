import { NextResponse } from "next/server";
import { getReturns } from "@/lib/db";

export async function GET() {
  try { return NextResponse.json(await getReturns()); }
  catch (e: unknown) { return NextResponse.json({ error: String(e) }, { status: 500 }); }
}
