import { NextResponse } from "next/server";
import { getStaff, appendAttendance, getAttendance, nextId } from "@/lib/db";

export async function POST(req: Request) {
  try {
    const { username, password, action } = await req.json();
    const staff = await getStaff();

    if (action === "logout") {
      const att = await import("@/lib/db").then(m => m.getAttendance());
      const user = staff.find(s => s.username === username);
      if (user) {
        const attendance = await getAttendance();
        await appendAttendance({ id: nextId(attendance), staff_id: user.id, staff_name: user.name, type: "logout", time: new Date().toISOString(), date: new Date().toISOString().split("T")[0] });
      }
      return NextResponse.json({ ok: true });
    }

    const user = staff.find(s => s.username === username && s.password === password && s.active);
    if (!user) return NextResponse.json({ error: "Invalid credentials" }, { status: 401 });

    const attendance = await getAttendance();
    await appendAttendance({ id: nextId(attendance), staff_id: user.id, staff_name: user.name, type: "login", time: new Date().toISOString(), date: new Date().toISOString().split("T")[0] });

    // Don't return password
    const { password: _pw, ...safeUser } = user;
    return NextResponse.json({ user: safeUser });
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : String(e);
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
