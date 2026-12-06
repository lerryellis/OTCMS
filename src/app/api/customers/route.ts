import { NextResponse } from "next/server";
import { getCustomers, saveCustomers, nextId } from "@/lib/db";

export async function GET() {
  try { return NextResponse.json(await getCustomers()); }
  catch (e: unknown) { return NextResponse.json({ error: String(e) }, { status: 500 }); }
}
export async function POST(req: Request) {
  try {
    const body = await req.json();
    const customers = await getCustomers();
    const customer = { ...body, id: nextId(customers) };
    customers.push(customer);
    await saveCustomers(customers);
    return NextResponse.json(customer);
  } catch (e: unknown) { return NextResponse.json({ error: String(e) }, { status: 500 }); }
}
export async function PUT(req: Request) {
  try {
    const body = await req.json();
    const customers = await getCustomers();
    const idx = customers.findIndex(c => c.id === body.id);
    if (idx < 0) return NextResponse.json({ error: "Not found" }, { status: 404 });
    customers[idx] = { ...customers[idx], ...body };
    await saveCustomers(customers);
    return NextResponse.json(customers[idx]);
  } catch (e: unknown) { return NextResponse.json({ error: String(e) }, { status: 500 }); }
}
