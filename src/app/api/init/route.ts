import { NextResponse } from "next/server";
import { ensureSheets } from "@/lib/sheets";
import { getStaff, saveStaff } from "@/lib/db";

export async function POST() {
  try {
    await ensureSheets();
    // Seed default staff if empty
    const staff = await getStaff();
    if (staff.length === 0) {
      await saveStaff([
        { id:1, name:"Owner", username:"owner", password:"owner123", role:"owner", pin:"0000", active:true, email:"" },
        { id:2, name:"Admin", username:"admin", password:"admin123", role:"admin", pin:"1234", active:true, email:"" },
        { id:3, name:"Staff User", username:"staff", password:"staff123", role:"staff", pin:"5678", active:true, email:"" },
      ]);
    }
    return NextResponse.json({ ok: true });
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : String(e);
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
