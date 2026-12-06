import { NextResponse } from "next/server";
import { getSales, appendSale, updateSaleStatus, getProducts, saveProducts, getReturns, appendReturn, nextId, type Sale } from "@/lib/db";

export async function GET() {
  try {
    return NextResponse.json(await getSales());
  } catch (e: unknown) {
    return NextResponse.json({ error: String(e) }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const body: Sale = await req.json();
    const sales = await getSales();
    const sale: Sale = { ...body, id: nextId(sales) };

    // Deduct stock
    const products = await getProducts();
    for (const item of sale.items) {
      const idx = products.findIndex(p => p.id === item.product_id);
      if (idx >= 0) {
        products[idx].qty = Math.max(0, products[idx].qty - item.qty);
        products[idx].last_sold = sale.date;
      }
    }
    await saveProducts(products);
    await appendSale(sale);
    return NextResponse.json(sale);
  } catch (e: unknown) {
    return NextResponse.json({ error: String(e) }, { status: 500 });
  }
}

export async function PUT(req: Request) {
  try {
    const { saleId, action, staffId, staffName } = await req.json();
    if (action === "return") {
      const sales = await getSales();
      const sale = sales.find(s => s.id === saleId);
      if (!sale) return NextResponse.json({ error: "Not found" }, { status: 404 });
      if (sale.status === "returned") return NextResponse.json({ error: "Already returned" }, { status: 400 });

      // Restock
      const products = await getProducts();
      for (const item of sale.items) {
        const idx = products.findIndex(p => p.id === item.product_id);
        if (idx >= 0) products[idx].qty += item.qty;
      }
      await saveProducts(products);
      await updateSaleStatus(saleId, "returned");

      const returns = await getReturns();
      await appendReturn({ id: nextId(returns), sale_id: saleId, receipt_no: sale.receipt_no, date: new Date().toISOString().split("T")[0], total: sale.total, staff_id: staffId, staff_name: staffName });

      return NextResponse.json({ ok: true });
    }
    return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  } catch (e: unknown) {
    return NextResponse.json({ error: String(e) }, { status: 500 });
  }
}
