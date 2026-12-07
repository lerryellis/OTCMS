import { google } from "googleapis";
import { JWT } from "google-auth-library";

const SPREADSHEET_ID = process.env.GOOGLE_SHEET_ID!;

function getAuth() {
  const client_email = process.env.GOOGLE_CLIENT_EMAIL;
  const raw_key = process.env.GOOGLE_PRIVATE_KEY || "";
  if (!client_email || !raw_key) throw new Error("GOOGLE_CLIENT_EMAIL or GOOGLE_PRIVATE_KEY is not set");

  // Normalize all possible newline encodings Vercel may produce
  const private_key = raw_key
    .replace(/\\\\n/g, "\n")  // double-escaped \\n (copied from raw JSON)
    .replace(/\\n/g, "\n")    // single-escaped \n
    .replace(/\r\n/g, "\n")   // Windows line endings
    .replace(/\r/g, "\n");    // old Mac line endings

  return new JWT({
    email: client_email,
    key: private_key,
    scopes: ["https://www.googleapis.com/auth/spreadsheets"],
  });
}

export async function getSheets() {
  return google.sheets({ version: "v4", auth: getAuth() });
}

export async function readSheet(sheetName: string): Promise<string[][]> {
  const sheets = await getSheets();
  const res = await sheets.spreadsheets.values.get({
    spreadsheetId: SPREADSHEET_ID,
    range: sheetName,
  });
  return (res.data.values as string[][]) || [];
}

export async function writeSheet(sheetName: string, values: (string | number | boolean | null)[][]): Promise<void> {
  const sheets = await getSheets();
  await sheets.spreadsheets.values.update({
    spreadsheetId: SPREADSHEET_ID,
    range: sheetName,
    valueInputOption: "USER_ENTERED",
    requestBody: { values },
  });
}

export async function appendRow(sheetName: string, row: (string | number | boolean | null)[]): Promise<void> {
  const sheets = await getSheets();
  await sheets.spreadsheets.values.append({
    spreadsheetId: SPREADSHEET_ID,
    range: sheetName,
    valueInputOption: "USER_ENTERED",
    insertDataOption: "INSERT_ROWS",
    requestBody: { values: [row] },
  });
}

export async function clearAndWrite(sheetName: string, values: (string | number | boolean | null)[][]): Promise<void> {
  const sheets = await getSheets();
  await sheets.spreadsheets.values.clear({
    spreadsheetId: SPREADSHEET_ID,
    range: sheetName,
  });
  if (values.length > 0) {
    await sheets.spreadsheets.values.update({
      spreadsheetId: SPREADSHEET_ID,
      range: sheetName,
      valueInputOption: "USER_ENTERED",
      requestBody: { values },
    });
  }
}

// Ensure all required sheets exist
export async function ensureSheets() {
  const sheets = await getSheets();
  const res = await sheets.spreadsheets.get({ spreadsheetId: SPREADSHEET_ID });
  const existing = (res.data.sheets || []).map((s) => s.properties?.title);

  const required = [
    "Products", "Sales", "SaleItems", "Expenses",
    "Purchases", "PurchaseItems", "Suppliers",
    "Staff", "Returns", "Customers", "Attendance",
  ];

  const toCreate = required.filter((name) => !existing.includes(name));
  if (toCreate.length === 0) return;

  await sheets.spreadsheets.batchUpdate({
    spreadsheetId: SPREADSHEET_ID,
    requestBody: {
      requests: toCreate.map((title) => ({
        addSheet: { properties: { title } },
      })),
    },
  });

  // Write headers
  const headers: Record<string, string[]> = {
    Products: ["id","name","brand","generic","category","dosage","purchase_price","selling_price","batch","mfg_date","expiry_date","min_stock","barcode","qty","supplier_id","last_sold"],
    Sales: ["id","date","time","subtotal","discount","total","payment","staff_id","staff_name","receipt_no","status"],
    SaleItems: ["sale_id","product_id","name","qty","unit_price","subtotal"],
    Expenses: ["id","date","description","category","amount","staff_id"],
    Purchases: ["id","date","supplier_id","supplier_name","total","invoice","staff_id"],
    PurchaseItems: ["purchase_id","product_id","name","qty","unit_cost","subtotal"],
    Suppliers: ["id","name","contact","email","address","notes"],
    Staff: ["id","name","username","password","role","pin","active","email"],
    Returns: ["id","sale_id","receipt_no","date","total","staff_id","staff_name"],
    Customers: ["id","name","contact","balance","notes"],
    Attendance: ["id","staff_id","staff_name","type","time","date"],
  };

  for (const name of toCreate) {
    if (headers[name]) {
      await appendRow(name, headers[name]);
    }
  }
}
