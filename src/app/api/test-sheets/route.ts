import { NextResponse } from "next/server";
import { isDemoMode } from "@/lib/db";

export async function GET() {
  if (isDemoMode()) {
    return NextResponse.json({
      ok: false,
      mode: "demo",
      message: "Google credentials not configured. Add GOOGLE_SHEET_ID and GOOGLE_SERVICE_ACCOUNT_JSON to .env.local",
    });
  }
  try {
    const { getSheets, ensureSheets } = await import("@/lib/sheets");
    const sheets = await getSheets();
    const res = await sheets.spreadsheets.get({
      spreadsheetId: process.env.GOOGLE_SHEET_ID!,
    });
    await ensureSheets();
    return NextResponse.json({
      ok: true,
      mode: "google-sheets",
      spreadsheet: res.data.properties?.title,
      sheetId: process.env.GOOGLE_SHEET_ID,
    });
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : String(e);
    return NextResponse.json({ ok: false, mode: "google-sheets", error: msg }, { status: 500 });
  }
}
