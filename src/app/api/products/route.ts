import { NextResponse } from "next/server";
import { getProducts, saveProducts, nextId, type Product } from "@/lib/db";

export async function GET() {
  try {
    return NextResponse.json(await getProducts());
  } catch (e: unknown) {
    return NextResponse.json({ error: String(e) }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const products = await getProducts();
    const product: Product = { ...body, id: nextId(products) };
    products.push(product);
    await saveProducts(products);
    return NextResponse.json(product);
  } catch (e: unknown) {
    return NextResponse.json({ error: String(e) }, { status: 500 });
  }
}

export async function PUT(req: Request) {
  try {
    const body = await req.json();
    const products = await getProducts();
    const idx = products.findIndex(p => p.id === body.id);
    if (idx < 0) return NextResponse.json({ error: "Not found" }, { status: 404 });
    products[idx] = { ...products[idx], ...body };
    await saveProducts(products);
    return NextResponse.json(products[idx]);
  } catch (e: unknown) {
    return NextResponse.json({ error: String(e) }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const { id } = await req.json();
    const products = await getProducts();
    await saveProducts(products.filter(p => p.id !== id));
    return NextResponse.json({ ok: true });
  } catch (e: unknown) {
    return NextResponse.json({ error: String(e) }, { status: 500 });
  }
}
