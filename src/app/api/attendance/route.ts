import { NextResponse } from "next/server";
import { getAttendance } from "@/lib/db";

export async function GET() {
  try { return NextResponse.json(await getAttendance()); }
  catch (e: unknown) { return NextResponse.json({ error: String(e) }, { status: 500 }); }
}
