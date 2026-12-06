import { NextResponse } from "next/server";
import { getExpenses, appendExpense, saveExpenses, nextId, type Expense } from "@/lib/db";

export async function GET() {
  try { return NextResponse.json(await getExpenses()); }
  catch (e: unknown) { return NextResponse.json({ error: String(e) }, { status: 500 }); }
}
export async function POST(req: Request) {
  try {
    const body = await req.json();
    const expenses = await getExpenses();
    const expense: Expense = { ...body, id: nextId(expenses) };
    await appendExpense(expense);
    return NextResponse.json(expense);
  } catch (e: unknown) { return NextResponse.json({ error: String(e) }, { status: 500 }); }
}
export async function DELETE(req: Request) {
  try {
    const { id } = await req.json();
    const expenses = await getExpenses();
    await saveExpenses(expenses.filter(e => e.id !== id));
    return NextResponse.json({ ok: true });
  } catch (e: unknown) { return NextResponse.json({ error: String(e) }, { status: 500 }); }
}
