import { NextResponse } from "next/server";
import { getSuppliers, saveSuppliers, nextId } from "@/lib/db";

export async function GET() {
  try { return NextResponse.json(await getSuppliers()); }
  catch (e: unknown) { return NextResponse.json({ error: String(e) }, { status: 500 }); }
}
export async function POST(req: Request) {
  try {
    const body = await req.json();
    const suppliers = await getSuppliers();
    const supplier = { ...body, id: nextId(suppliers) };
    suppliers.push(supplier);
    await saveSuppliers(suppliers);
    return NextResponse.json(supplier);
  } catch (e: unknown) { return NextResponse.json({ error: String(e) }, { status: 500 }); }
}
export async function PUT(req: Request) {
  try {
    const body = await req.json();
    const suppliers = await getSuppliers();
    const idx = suppliers.findIndex(s => s.id === body.id);
    if (idx < 0) return NextResponse.json({ error: "Not found" }, { status: 404 });
    suppliers[idx] = { ...suppliers[idx], ...body };
    await saveSuppliers(suppliers);
    return NextResponse.json(suppliers[idx]);
  } catch (e: unknown) { return NextResponse.json({ error: String(e) }, { status: 500 }); }
}
