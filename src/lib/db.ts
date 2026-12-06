import { readSheet, clearAndWrite, appendRow } from "./sheets";
import { isDemoMode, demoGet, demoSet, demoAppend } from "./demo-store";

function toNum(v: string | undefined) { return parseFloat(v || "0") || 0; }
function toInt(v: string | undefined) { return parseInt(v || "0") || 0; }
function toBool(v: string | undefined) { return v === "true" || v === "TRUE" || v === "1"; }

export { isDemoMode };

// ── Products ─────────────────────────────────────────────────
export interface Product {
  id: number; name: string; brand: string; generic: string;
  category: string; dosage: string; purchase_price: number;
  selling_price: number; batch: string; mfg_date: string;
  expiry_date: string; min_stock: number; barcode: string;
  qty: number; supplier_id: number | null; last_sold: string;
}

function rowToProduct(r: string[]): Product {
  return { id:toInt(r[0]),name:r[1]||"",brand:r[2]||"",generic:r[3]||"",category:r[4]||"",dosage:r[5]||"",purchase_price:toNum(r[6]),selling_price:toNum(r[7]),batch:r[8]||"",mfg_date:r[9]||"",expiry_date:r[10]||"",min_stock:toInt(r[11]),barcode:r[12]||"",qty:toInt(r[13]),supplier_id:r[14]?toInt(r[14]):null,last_sold:r[15]||"" };
}
function productToRow(p: Product): (string|number|null)[] {
  return [p.id,p.name,p.brand,p.generic,p.category,p.dosage,p.purchase_price,p.selling_price,p.batch,p.mfg_date,p.expiry_date,p.min_stock,p.barcode,p.qty,p.supplier_id??null,p.last_sold];
}

export async function getProducts(): Promise<Product[]> {
  if (isDemoMode()) return demoGet("products") as Product[];
  const rows = await readSheet("Products");
  return rows.slice(1).filter(r=>r[0]).map(rowToProduct);
}
export async function saveProducts(products: Product[]) {
  if (isDemoMode()) { demoSet("products", products); return; }
  const header = ["id","name","brand","generic","category","dosage","purchase_price","selling_price","batch","mfg_date","expiry_date","min_stock","barcode","qty","supplier_id","last_sold"];
  await clearAndWrite("Products", [header, ...products.map(productToRow)]);
}

// ── Sales ────────────────────────────────────────────────────
export interface SaleItem { product_id:number;name:string;qty:number;unit_price:number;subtotal:number; }
export interface Sale {
  id:number;date:string;time:string;items:SaleItem[];subtotal:number;
  discount:number;total:number;payment:string;staff_id:number;
  staff_name:string;receipt_no:string;status:string;
}

export async function getSales(): Promise<Sale[]> {
  if (isDemoMode()) return demoGet("sales") as Sale[];
  const [salesRows, itemRows] = await Promise.all([readSheet("Sales"), readSheet("SaleItems")]);
  const itemsBySale: Record<number, SaleItem[]> = {};
  itemRows.slice(1).filter(r=>r[0]).forEach(r => {
    const sid = toInt(r[0]);
    if (!itemsBySale[sid]) itemsBySale[sid] = [];
    itemsBySale[sid].push({ product_id:toInt(r[1]),name:r[2]||"",qty:toInt(r[3]),unit_price:toNum(r[4]),subtotal:toNum(r[5]) });
  });
  return salesRows.slice(1).filter(r=>r[0]).map(r => ({
    id:toInt(r[0]),date:r[1]||"",time:r[2]||"",subtotal:toNum(r[3]),discount:toNum(r[4]),total:toNum(r[5]),payment:r[6]||"cash",staff_id:toInt(r[7]),staff_name:r[8]||"",receipt_no:r[9]||"",status:r[10]||"completed",items:itemsBySale[toInt(r[0])]||[]
  }));
}

export async function appendSale(sale: Sale) {
  if (isDemoMode()) { demoAppend("sales", sale); return; }
  const saleRow = [sale.id,sale.date,sale.time,sale.subtotal,sale.discount,sale.total,sale.payment,sale.staff_id,sale.staff_name,sale.receipt_no,sale.status];
  await appendRow("Sales", saleRow);
  for (const item of sale.items) {
    await appendRow("SaleItems", [sale.id, item.product_id, item.name, item.qty, item.unit_price, item.subtotal]);
  }
}

export async function updateSaleStatus(saleId: number, status: string) {
  if (isDemoMode()) {
    const sales = demoGet("sales") as Sale[];
    const idx = sales.findIndex(s => s.id === saleId);
    if (idx >= 0) sales[idx].status = status;
    demoSet("sales", sales);
    return;
  }
  const rows = await readSheet("Sales");
  const header = rows[0];
  const updated = rows.slice(1).map(r => toInt(r[0]) === saleId ? [...r.slice(0,10), status] : r);
  await clearAndWrite("Sales", [header, ...updated]);
}

// ── Expenses ─────────────────────────────────────────────────
export interface Expense { id:number;date:string;description:string;category:string;amount:number;staff_id:number; }

export async function getExpenses(): Promise<Expense[]> {
  if (isDemoMode()) return demoGet("expenses") as Expense[];
  const rows = await readSheet("Expenses");
  return rows.slice(1).filter(r=>r[0]).map(r=>({ id:toInt(r[0]),date:r[1]||"",description:r[2]||"",category:r[3]||"",amount:toNum(r[4]),staff_id:toInt(r[5]) }));
}
export async function appendExpense(e: Expense) {
  if (isDemoMode()) { demoAppend("expenses", e); return; }
  await appendRow("Expenses", [e.id,e.date,e.description,e.category,e.amount,e.staff_id]);
}
export async function saveExpenses(expenses: Expense[]) {
  if (isDemoMode()) { demoSet("expenses", expenses); return; }
  const header = ["id","date","description","category","amount","staff_id"];
  await clearAndWrite("Expenses", [header, ...expenses.map(e=>[e.id,e.date,e.description,e.category,e.amount,e.staff_id])]);
}

// ── Purchases ────────────────────────────────────────────────
export interface PurchaseItem { product_id:number;name:string;qty:number;unit_cost:number;subtotal:number; }
export interface Purchase { id:number;date:string;supplier_id:number;supplier_name:string;items:PurchaseItem[];total:number;invoice:string;staff_id:number; }

export async function getPurchases(): Promise<Purchase[]> {
  if (isDemoMode()) return demoGet("purchases") as Purchase[];
  const [purRows, itemRows] = await Promise.all([readSheet("Purchases"), readSheet("PurchaseItems")]);
  const itemsByPur: Record<number, PurchaseItem[]> = {};
  itemRows.slice(1).filter(r=>r[0]).forEach(r => {
    const pid = toInt(r[0]);
    if (!itemsByPur[pid]) itemsByPur[pid] = [];
    itemsByPur[pid].push({ product_id:toInt(r[1]),name:r[2]||"",qty:toInt(r[3]),unit_cost:toNum(r[4]),subtotal:toNum(r[5]) });
  });
  return purRows.slice(1).filter(r=>r[0]).map(r => ({ id:toInt(r[0]),date:r[1]||"",supplier_id:toInt(r[2]),supplier_name:r[3]||"",total:toNum(r[4]),invoice:r[5]||"",staff_id:toInt(r[6]),items:itemsByPur[toInt(r[0])]||[] }));
}
export async function appendPurchase(p: Purchase) {
  if (isDemoMode()) { demoAppend("purchases", p); return; }
  await appendRow("Purchases", [p.id,p.date,p.supplier_id,p.supplier_name,p.total,p.invoice,p.staff_id]);
  for (const item of p.items) {
    await appendRow("PurchaseItems", [p.id,item.product_id,item.name,item.qty,item.unit_cost,item.subtotal]);
  }
}

// ── Suppliers ────────────────────────────────────────────────
export interface Supplier { id:number;name:string;contact:string;email:string;address:string;notes:string; }

export async function getSuppliers(): Promise<Supplier[]> {
  if (isDemoMode()) return demoGet("suppliers") as Supplier[];
  const rows = await readSheet("Suppliers");
  return rows.slice(1).filter(r=>r[0]).map(r=>({ id:toInt(r[0]),name:r[1]||"",contact:r[2]||"",email:r[3]||"",address:r[4]||"",notes:r[5]||"" }));
}
export async function saveSuppliers(suppliers: Supplier[]) {
  if (isDemoMode()) { demoSet("suppliers", suppliers); return; }
  const header = ["id","name","contact","email","address","notes"];
  await clearAndWrite("Suppliers", [header, ...suppliers.map(s=>[s.id,s.name,s.contact,s.email,s.address,s.notes])]);
}

// ── Staff ────────────────────────────────────────────────────
export interface StaffMember { id:number;name:string;username:string;password:string;role:string;pin:string;active:boolean;email:string; }

export async function getStaff(): Promise<StaffMember[]> {
  if (isDemoMode()) return demoGet("staff") as StaffMember[];
  const rows = await readSheet("Staff");
  return rows.slice(1).filter(r=>r[0]).map(r=>({ id:toInt(r[0]),name:r[1]||"",username:r[2]||"",password:r[3]||"",role:r[4]||"staff",pin:r[5]||"",active:toBool(r[6]),email:r[7]||"" }));
}
export async function saveStaff(staff: StaffMember[]) {
  if (isDemoMode()) { demoSet("staff", staff); return; }
  const header = ["id","name","username","password","role","pin","active","email"];
  await clearAndWrite("Staff", [header, ...staff.map(s=>[s.id,s.name,s.username,s.password,s.role,s.pin,s.active,s.email])]);
}

// ── Returns ──────────────────────────────────────────────────
export interface Return { id:number;sale_id:number;receipt_no:string;date:string;total:number;staff_id:number;staff_name:string; }

export async function getReturns(): Promise<Return[]> {
  if (isDemoMode()) return demoGet("returns") as Return[];
  const rows = await readSheet("Returns");
  return rows.slice(1).filter(r=>r[0]).map(r=>({ id:toInt(r[0]),sale_id:toInt(r[1]),receipt_no:r[2]||"",date:r[3]||"",total:toNum(r[4]),staff_id:toInt(r[5]),staff_name:r[6]||"" }));
}
export async function appendReturn(ret: Return) {
  if (isDemoMode()) { demoAppend("returns", ret); return; }
  await appendRow("Returns", [ret.id,ret.sale_id,ret.receipt_no,ret.date,ret.total,ret.staff_id,ret.staff_name]);
}

// ── Customers ────────────────────────────────────────────────
export interface Customer { id:number;name:string;contact:string;balance:number;notes:string; }

export async function getCustomers(): Promise<Customer[]> {
  if (isDemoMode()) return demoGet("customers") as Customer[];
  const rows = await readSheet("Customers");
  return rows.slice(1).filter(r=>r[0]).map(r=>({ id:toInt(r[0]),name:r[1]||"",contact:r[2]||"",balance:toNum(r[3]),notes:r[4]||"" }));
}
export async function saveCustomers(customers: Customer[]) {
  if (isDemoMode()) { demoSet("customers", customers); return; }
  const header = ["id","name","contact","balance","notes"];
  await clearAndWrite("Customers", [header, ...customers.map(c=>[c.id,c.name,c.contact,c.balance,c.notes])]);
}

// ── Attendance ───────────────────────────────────────────────
export interface AttendanceEntry { id:number;staff_id:number;staff_name:string;type:string;time:string;date:string; }

export async function getAttendance(): Promise<AttendanceEntry[]> {
  if (isDemoMode()) return demoGet("attendance") as AttendanceEntry[];
  const rows = await readSheet("Attendance");
  return rows.slice(1).filter(r=>r[0]).map(r=>({ id:toInt(r[0]),staff_id:toInt(r[1]),staff_name:r[2]||"",type:r[3]||"",time:r[4]||"",date:r[5]||"" }));
}
export async function appendAttendance(entry: AttendanceEntry) {
  if (isDemoMode()) { demoAppend("attendance", entry); return; }
  await appendRow("Attendance", [entry.id,entry.staff_id,entry.staff_name,entry.type,entry.time,entry.date]);
}

// ── Helpers ──────────────────────────────────────────────────
export function nextId(arr: {id:number}[]) {
  return arr.length ? Math.max(...arr.map(x=>x.id)) + 1 : 1;
}
