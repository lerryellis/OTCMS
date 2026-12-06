import { google } from "googleapis";

const SPREADSHEET_ID = process.env.GOOGLE_SHEET_ID!;

function getAuth() {
  const raw = process.env.GOOGLE_SERVICE_ACCOUNT_JSON;
  if (!raw) throw new Error("GOOGLE_SERVICE_ACCOUNT_JSON is not set");
  const credentials = JSON.parse(raw);
  // Vercel sometimes escapes the newlines in private_key — fix them
  if (credentials.private_key) {
    credentials.private_key = credentials.private_key.replace(/\\n/g, "\n");
  }
  return new google.auth.GoogleAuth({
    credentials,
    scopes: ["https://www.googleapis.com/auth/spreadsheets"],
  });
}

export async function getSheets() {
  const auth = getAuth();
  return google.sheets({ version: "v4", auth });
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
