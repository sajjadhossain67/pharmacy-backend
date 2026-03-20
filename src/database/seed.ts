import { DataSource } from "typeorm";
import * as bcrypt from "bcrypt";
import * as dotenv from "dotenv";

dotenv.config();

const dataSource = new DataSource({
  type: "postgres",
  host: process.env.DB_HOST || "localhost",
  port: Number(process.env.DB_PORT) || 5432,
  username: process.env.DB_USERNAME || "postgres",
  password: process.env.DB_PASSWORD || "password",
  database: process.env.DB_NAME || "pharmacy_db",
  entities: [__dirname + "/../**/*.entity{.ts,.js}"],
  synchronize: true,
});

async function seed() {
  await dataSource.initialize();
  console.log("🌱 Seeding database...");

  // ── Users ──────────────────────────────────────────────────────────────────
  const userRepo = dataSource.getRepository("users");
  const existingSuperAdmin = await userRepo.findOne({
    where: { username: "superadmin" },
  });
  if (!existingSuperAdmin) {
    await userRepo.save({
      username: "superadmin",
      full_name: "Super Administrator",
      email: "superadmin@pharmacy.com",
      password_hash: await bcrypt.hash("allahhakim", 12),
      role: "admin",
    });
    console.log("  ✅ Super admin user created (superadmin / allahhakim)");
  }

  const existingAdmin = await userRepo.findOne({
    where: { username: "admin" },
  });
  if (!existingAdmin) {
    await userRepo.save({
      username: "admin",
      full_name: "System Administrator",
      email: "admin@pharmacy.com",
      password_hash: await bcrypt.hash("admin123", 12),
      role: "admin",
    });
    console.log("  ✅ Admin user created (admin / admin123)");
  }

  const existingStaff = await userRepo.findOne({
    where: { username: "staff" },
  });
  if (!existingStaff) {
    await userRepo.save({
      username: "staff",
      full_name: "Pharmacy Staff",
      email: "staff@pharmacy.com",
      password_hash: await bcrypt.hash("staff123", 12),
      role: "staff",
    });
    console.log("  ✅ Staff user created (staff / staff123)");
  }

  // ── Medicines ──────────────────────────────────────────────────────────────
  const medicineRepo = dataSource.getRepository("medicines");
  const medicines = [
    {
      name: "Paracetamol 500mg",
      generic_name: "Paracetamol",
      barcode: "MED-001",
      brand: "Square",
      category: "Analgesic",
      unit: "Pcs",
      price: 1.5,
      cost_price: 0.8,
      stock_quantity: 500,
      vat_percent: 0,
    },
    {
      name: "Amoxicillin 500mg",
      generic_name: "Amoxicillin",
      barcode: "MED-002",
      brand: "Beximco",
      category: "Antibiotic",
      unit: "Pcs",
      price: 8.0,
      cost_price: 4.5,
      stock_quantity: 200,
      vat_percent: 5,
    },
    {
      name: "Metformin 500mg",
      generic_name: "Metformin HCl",
      barcode: "MED-003",
      brand: "ACI",
      category: "Antidiabetic",
      unit: "Pcs",
      price: 3.5,
      cost_price: 1.8,
      stock_quantity: 300,
      discount_percent: 5,
      vat_percent: 0,
    },
    {
      name: "Omeprazole 20mg",
      generic_name: "Omeprazole",
      barcode: "MED-004",
      brand: "Opsonin",
      category: "Antacid",
      unit: "Pcs",
      price: 5.0,
      cost_price: 2.5,
      stock_quantity: 150,
      vat_percent: 0,
    },
    {
      name: "Cetirizine 10mg",
      generic_name: "Cetirizine HCl",
      barcode: "MED-005",
      brand: "Square",
      category: "Antihistamine",
      unit: "Pcs",
      price: 4.0,
      cost_price: 2.0,
      stock_quantity: 250,
      vat_percent: 0,
    },
    {
      name: "Vitamin C 500mg",
      generic_name: "Ascorbic Acid",
      barcode: "MED-006",
      brand: "Renata",
      category: "Vitamin",
      unit: "Pcs",
      price: 6.0,
      cost_price: 3.0,
      stock_quantity: 400,
      discount_percent: 10,
      vat_percent: 5,
    },
    {
      name: "Insulin Glargine 100IU",
      generic_name: "Insulin Glargine",
      barcode: "MED-007",
      brand: "Novo Nordisk",
      category: "Antidiabetic",
      unit: "Pcs",
      price: 450.0,
      cost_price: 300.0,
      stock_quantity: 50,
      vat_percent: 0,
    },
    {
      name: "Atorvastatin 10mg",
      generic_name: "Atorvastatin",
      barcode: "MED-008",
      brand: "ACI",
      category: "Statin",
      unit: "Pcs",
      price: 7.5,
      cost_price: 4.0,
      stock_quantity: 180,
      vat_percent: 0,
    },
  ];

  for (const med of medicines) {
    const exists = await medicineRepo.findOne({
      where: { barcode: med.barcode },
    });
    if (!exists) {
      await medicineRepo.save(med);
    }
  }
  console.log("  ✅ Sample medicines seeded");

  // ── Customers ──────────────────────────────────────────────────────────────
  const customerRepo = dataSource.getRepository("customers");
  const customers = [
    {
      customer_type: "individual",
      salutation: "Mr.",
      name: "Rahul Ahmed",
      display_name: "Rahul",
      phone: "01711000001",
      email: "rahul@example.com",
      billing_address: "Dhaka, Bangladesh",
    },
    {
      customer_type: "individual",
      salutation: "Ms.",
      name: "Fatima Khan",
      display_name: "Fatima",
      phone: "01711000002",
      email: "fatima@example.com",
    },
    {
      customer_type: "business",
      name: "MedCare Clinic",
      display_name: "MedCare",
      phone: "01711000003",
      email: "info@medcare.com",
      billing_address: "Gulshan, Dhaka",
    },
  ];

  for (const cust of customers) {
    const exists = await customerRepo.findOne({ where: { phone: cust.phone } });
    if (!exists) {
      await customerRepo.save(cust);
    }
  }
  console.log("  ✅ Sample customers seeded");

  await dataSource.destroy();
  console.log("\n✨ Seeding complete!\n");
}

seed().catch((err) => {
  console.error("Seeding failed:", err);
  process.exit(1);
});
