import { NextResponse } from "next/server";
import { getPurchases, appendPurchase, getProducts, saveProducts, nextId, type Purchase } from "@/lib/db";

export async function GET() {
  try { return NextResponse.json(await getPurchases()); }
  catch (e: unknown) { return NextResponse.json({ error: String(e) }, { status: 500 }); }
}
export async function POST(req: Request) {
  try {
    const body: Purchase = await req.json();
    const purchases = await getPurchases();
    const purchase: Purchase = { ...body, id: nextId(purchases) };
    // Update stock
    const products = await getProducts();
    for (const item of purchase.items) {
      const idx = products.findIndex(p => p.id === item.product_id);
      if (idx >= 0) products[idx].qty += item.qty;
    }
    await saveProducts(products);
    await appendPurchase(purchase);
    return NextResponse.json(purchase);
  } catch (e: unknown) { return NextResponse.json({ error: String(e) }, { status: 500 }); }
}
