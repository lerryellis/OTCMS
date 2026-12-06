import { NextResponse } from "next/server";
import { getStaff, saveStaff, nextId } from "@/lib/db";

export async function GET() {
  try {
    const staff = await getStaff();
    return NextResponse.json(staff.map(({ password: _pw, ...s }) => s));
  } catch (e: unknown) { return NextResponse.json({ error: String(e) }, { status: 500 }); }
}
export async function POST(req: Request) {
  try {
    const body = await req.json();
    const staff = await getStaff();
    const member = { ...body, id: nextId(staff) };
    staff.push(member);
    await saveStaff(staff);
    const { password: _pw, ...safe } = member;
    return NextResponse.json(safe);
  } catch (e: unknown) { return NextResponse.json({ error: String(e) }, { status: 500 }); }
}
export async function PUT(req: Request) {
  try {
    const body = await req.json();
    const staff = await getStaff();
    const idx = staff.findIndex(s => s.id === body.id);
    if (idx < 0) return NextResponse.json({ error: "Not found" }, { status: 404 });
    staff[idx] = { ...staff[idx], ...body };
    if (!body.password) staff[idx].password = staff[idx].password; // keep existing
    await saveStaff(staff);
    const { password: _pw, ...safe } = staff[idx];
    return NextResponse.json(safe);
  } catch (e: unknown) { return NextResponse.json({ error: String(e) }, { status: 500 }); }
}
