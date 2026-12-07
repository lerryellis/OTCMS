// In-memory store used when Google credentials are not configured.
// Data resets on server restart — connect Google Sheets for persistence.

function future(days: number) {
  const d = new Date(); d.setDate(d.getDate() + days); return d.toISOString().split('T')[0];
}
function past(days: number) {
  const d = new Date(); d.setDate(d.getDate() - days); return d.toISOString().split('T')[0];
}
const td = new Date().toISOString().split('T')[0];

const store: Record<string, unknown[]> = {
  products: [
    { id:1,name:'Paracetamol 500mg',brand:'Panadol',generic:'Paracetamol',category:'Analgesic',dosage:'Tablet',purchase_price:2.50,selling_price:4.00,batch:'B2401',mfg_date:'2024-01-01',expiry_date:future(400),min_stock:50,barcode:'PC500001',qty:120,supplier_id:1,last_sold:past(5) },
    { id:2,name:'Amoxicillin 250mg',brand:'Amoxil',generic:'Amoxicillin',category:'Antibiotic',dosage:'Capsule',purchase_price:8.00,selling_price:15.00,batch:'B2402',mfg_date:'2024-02-01',expiry_date:future(80),min_stock:30,barcode:'AM250002',qty:12,supplier_id:1,last_sold:past(2) },
    { id:3,name:'ORS Sachet',brand:'Dioralyte',generic:'Oral Rehydration Salts',category:'Rehydration',dosage:'Powder',purchase_price:1.00,selling_price:2.50,batch:'B2403',mfg_date:'2024-03-01',expiry_date:future(25),min_stock:40,barcode:'ORS00003',qty:8,supplier_id:2,last_sold:past(10) },
    { id:4,name:'Ibuprofen 400mg',brand:'Brufen',generic:'Ibuprofen',category:'Analgesic',dosage:'Tablet',purchase_price:3.00,selling_price:6.00,batch:'B2404',mfg_date:'2023-06-01',expiry_date:future(55),min_stock:40,barcode:'IB400004',qty:65,supplier_id:1,last_sold:past(1) },
    { id:5,name:'Metronidazole 400mg',brand:'Flagyl',generic:'Metronidazole',category:'Antibiotic',dosage:'Tablet',purchase_price:4.50,selling_price:9.00,batch:'B2405',mfg_date:'2024-01-15',expiry_date:future(200),min_stock:25,barcode:'MT400005',qty:45,supplier_id:2,last_sold:past(90) },
    { id:6,name:'Cetrizine 10mg',brand:'Zyrtec',generic:'Cetrizine',category:'Antihistamine',dosage:'Tablet',purchase_price:3.50,selling_price:7.00,batch:'B2406',mfg_date:'2024-04-01',expiry_date:future(300),min_stock:20,barcode:'CZ100006',qty:3,supplier_id:1,last_sold:past(3) },
    { id:7,name:'Zinc Oxide Cream',brand:'ZincCare',generic:'Zinc Oxide',category:'Topical',dosage:'Cream',purchase_price:5.00,selling_price:12.00,batch:'B2407',mfg_date:'2024-02-01',expiry_date:future(500),min_stock:10,barcode:'ZO000007',qty:22,supplier_id:2,last_sold:past(45) },
    { id:8,name:'Gauze Bandage 5cm',brand:'MedBand',generic:'N/A',category:'Surgical',dosage:'Bandage',purchase_price:2.00,selling_price:4.50,batch:'B2408',mfg_date:'2023-01-01',expiry_date:future(-5),min_stock:30,barcode:'GB500008',qty:15,supplier_id:2,last_sold:past(20) },
    { id:9,name:'Vitamin C 500mg',brand:'Redoxon',generic:'Ascorbic Acid',category:'Vitamin',dosage:'Tablet',purchase_price:12.00,selling_price:22.00,batch:'B2409',mfg_date:'2024-05-01',expiry_date:future(600),min_stock:15,barcode:'VC500009',qty:30,supplier_id:1,last_sold:past(7) },
    { id:10,name:'Cough Syrup 100ml',brand:'Benylin',generic:'Dextromethorphan',category:'Respiratory',dosage:'Liquid',purchase_price:7.00,selling_price:14.00,batch:'B2410',mfg_date:'2024-03-01',expiry_date:future(150),min_stock:20,barcode:'CS100010',qty:18,supplier_id:2,last_sold:past(4) },
  ],
  sales: [
    { id:1,date:td,time:'09:15',items:[{product_id:1,name:'Paracetamol 500mg',qty:3,unit_price:4.00,subtotal:12.00},{product_id:4,name:'Ibuprofen 400mg',qty:2,unit_price:6.00,subtotal:12.00}],subtotal:24.00,discount:0,total:24.00,payment:'cash',staff_id:2,staff_name:'Admin',receipt_no:'RCP0001',status:'completed' },
    { id:2,date:td,time:'10:30',items:[{product_id:9,name:'Vitamin C 500mg',qty:1,unit_price:22.00,subtotal:22.00}],subtotal:22.00,discount:2.00,total:20.00,payment:'momo',staff_id:3,staff_name:'Staff User',receipt_no:'RCP0002',status:'completed' },
    { id:3,date:td,time:'11:45',items:[{product_id:10,name:'Cough Syrup 100ml',qty:2,unit_price:14.00,subtotal:28.00},{product_id:3,name:'ORS Sachet',qty:4,unit_price:2.50,subtotal:10.00}],subtotal:38.00,discount:0,total:38.00,payment:'cash',staff_id:2,staff_name:'Admin',receipt_no:'RCP0003',status:'completed' },
    { id:4,date:past(1),time:'14:20',items:[{product_id:2,name:'Amoxicillin 250mg',qty:1,unit_price:15.00,subtotal:15.00}],subtotal:15.00,discount:0,total:15.00,payment:'momo',staff_id:3,staff_name:'Staff User',receipt_no:'RCP0004',status:'completed' },
    { id:5,date:past(1),time:'16:00',items:[{product_id:1,name:'Paracetamol 500mg',qty:5,unit_price:4.00,subtotal:20.00}],subtotal:20.00,discount:0,total:20.00,payment:'cash',staff_id:3,staff_name:'Staff User',receipt_no:'RCP0005',status:'completed' },
  ],
  expenses: [
    { id:1,date:td,description:'Electricity bill',category:'Utilities',amount:150.00,staff_id:2 },
    { id:2,date:td,description:'Shop rent',category:'Rent',amount:800.00,staff_id:2 },
    { id:3,date:past(1),description:'Cleaning supplies',category:'Supplies',amount:45.00,staff_id:3 },
  ],
  purchases: [
    { id:1,date:past(3),supplier_id:1,supplier_name:'PharmaCo Ltd',items:[{product_id:1,name:'Paracetamol 500mg',qty:200,unit_cost:2.50,subtotal:500}],total:500,invoice:'INV-001',staff_id:2 },
  ],
  suppliers: [
    { id:1,name:'PharmaCo Ltd',contact:'0244123456',email:'pharmaco@email.com',address:'123 Main St, Accra',notes:'Primary supplier' },
    { id:2,name:'MediSupply Ghana',contact:'0201987654',email:'medisupply@email.com',address:'45 Ring Rd, Kumasi',notes:'' },
  ],
  staff: [
    { id:1,name:'Owner',username:'owner',password:'owner123',role:'owner',pin:'0000',active:true,email:'' },
    { id:2,name:'Admin',username:'admin',password:'admin123',role:'admin',pin:'1234',active:true,email:'' },
    { id:3,name:'Staff User',username:'staff',password:'staff123',role:'staff',pin:'5678',active:true,email:'' },
  ],
  returns: [],
  customers: [
    { id:1,name:'Kofi Asante',contact:'0244111222',balance:45.00,notes:'Regular customer' },
  ],
  attendance: [],
};

export function demoGet(key: string): unknown[] {
  return JSON.parse(JSON.stringify(store[key] || []));
}

export function demoSet(key: string, value: unknown[]) {
  store[key] = JSON.parse(JSON.stringify(value));
}

export function demoAppend(key: string, row: unknown) {
  if (!store[key]) store[key] = [];
  store[key].push(JSON.parse(JSON.stringify(row)));
}

export function isDemoMode(): boolean {
  return !process.env.GOOGLE_CLIENT_EMAIL || !process.env.GOOGLE_PRIVATE_KEY || !process.env.GOOGLE_SHEET_ID;
}
